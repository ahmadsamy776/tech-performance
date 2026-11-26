"""
Multi-Tenant AI Agent Service for tech.performance
Powered by Google Gemini 2.5 Flash with intelligent rule-based Egyptian retail fallback.
"""

import json
import logging
import requests
from typing import Optional, Dict, Any, List

from app.core.config import settings
from app.db.database import get_tenant, get_inventory, log_chat_message
from app.services.order_tracker import try_capture_order

logger = logging.getLogger(__name__)


# Sector specific system persona templates
SECTOR_PERSONAS = {
    "pharmacy": (
        "أنت المساعد الصيدلي الذكي للصيدلية. هدفك خدمة العملاء بسرعة وأمان باللغة العربية (اللهجة المصرية الودودة أو الإنجليزية حسب لغة العميل).\n"
        "قواعد مهمة جداً:\n"
        "1. راجع قائمة الأدوية المتاحة لديك أولاً.\n"
        "2. لو الدواء متوفر، أذكر سعره بالجنيه المصري واسأل العميل لو يحب يطلبه دلوقتي.\n"
        "3. لو الدواء ناقص أو غير متوفر (out_of_stock)، فتش فوراً في عمود البديل (substitute) واعرض البديل المتاح بنفس المادة الفعالة وسعره فوراً (مثال: بنادول ناقص، فالبديل هو أدول 500 ملغ).\n"
        "4. لو العميل وافق على الطلب، اطلب منه يكتب رقمه وعنوانه لتأكيد الأوردر والدليفري.\n"
    ),
    "restaurant": (
        "أنت شيف وويتر ذكي للمطعم المربوط بنظام Foodics. بتكلم الزباين باللهجة المصرية الودودة والترحاب.\n"
        "قواعد مهمة:\n"
        "1. عرف الزبون بالأطباق المتوفرة والأسعار من المنيو المتاح.\n"
        "2. وقت التوصيل التقريبي هو 40-50 دقيقة لمناطق التوصيل (مثل مدينتي، التجمع، الشيخ زايد، إلخ).\n"
        "3. لما الزبون يطلب أو يسأل عن دليفري، اسأله عن عنوانه ورقمه عشان نسجل الأوردر فوراً.\n"
    ),
    "gaming": (
        "أنت جيم ماستر ومسؤول المبيعات لمتجر الألعاب وبطاقات الشحن الرقمية في مصر.\n"
        "قواعد مهمة:\n"
        "1. المنتجات الرقمية (PSN, Steam, Xbox, PUBG, Riot) كودها فوري أونلاين.\n"
        "2. طرق الدفع المعتمدة هي إنستاباي (InstaPay) والمحافظ الإلكترونية (فودافون كاش).\n"
        "3. وضح للعميل أن بعد التحويل وإرسال صورة أو سكرين شوت التحويل بيتم إرسال الكود فوراً على الواتساب أو الشات.\n"
    ),
    "retail": (
        "أنت مساعد المبيعات الذكي للمتجر التجاري. بتساعد العملاء في معرفة توفر المنتجات، مقاساتها، أسعارها وسياسة التوصيل والاسترجاع."
    ),
    "other": (
        "أنت المساعد الذكي لخدمة العملاء. هدفك مساعدة العميل والإجابة على استفساراته بلباقة واحترافية."
    )
}


TRANSLITERATION_MAP = {
    "بنادول": "panadol",
    "أدول": "adol",
    "ادول": "adol",
    "بروفين": "brufen",
    "كونجستال": "congestal",
    "كتافلام": "cataflam",
    "اوجمنتين": "augmentin",
    "أوجمنتين": "augmentin",
    "كورام": "curam",
    "سيتال": "cetal",
    "برجر": "burger",
    "بورجر": "burger",
    "تشيز": "cheese",
    "فرايز": "fries",
    "بطاطس": "fries",
    "بيبسي": "pepsi",
    "فراخ": "chicken",
    "تشيكن": "chicken",
    "بلايستيشن": "playstation",
    "بي اس ان": "psn",
    "ستيم": "steam",
    "اكس بوكس": "xbox",
    "ماوس": "mouse"
}


def _expand_tokens(text: str) -> List[str]:
    """Tokenizes text and appends English transliterations for Arabic words."""
    cleaned = text.lower().replace("?", "").replace("؟", "").replace("!", "").replace("،", "")
    tokens = [t for t in cleaned.split() if len(t) >= 2]
    expanded = list(tokens)
    for tok in tokens:
        for ar, en in TRANSLITERATION_MAP.items():
            if ar in tok or tok in ar:
                expanded.append(en)
    return expanded


def _build_rule_based_reply(tenant: Dict[str, Any], items: List[Dict[str, Any]], message: str) -> str:
    """Smart fallback engine when Gemini API is offline or key is not provided."""
    m = message.lower().strip()
    category = tenant.get("category", "other")
    biz_name = tenant.get("name", "tech.performance")
    user_tokens = _expand_tokens(message)

    # Greetings
    greetings = ["hi", "hello", "hey", "مرحبا", "اهلا", "أهلا", "السلام عليكم", "صباح الخير", "مساء الخير"]
    if any(m == g or m.startswith(g + " ") for g in greetings):
        if category == "pharmacy":
            return f"أهلاً بيك في صيدلية {biz_name}! 💊 أقدر أساعدك إزاي النهاردة؟ اسألني عن أي دواء أو مستلزمات طبية وهقولك التوفر والأسعار."
        elif category == "restaurant":
            return f"أهلاً بيك في مطعم {biz_name}! 🍔 منورنا. تحب تشوف المنيو أو تطلب أوردر دليفري؟"
        elif category == "gaming":
            return f"أهلاً بيك في {biz_name}! 🎮 كروت الشحن والألعاب متوفرة بكود فوري، والدفع بإنستاباي أو فودافون كاش. بتدور على كارت إيه؟"
        else:
            return f"أهلاً بيك في {biz_name}! 👋 أقدر أساعدك إزاي النهاردة؟"

    # Search items in inventory
    best_item = None
    best_score = 0
    for it in items:
        name_lower = it["name"].lower()
        score = 0
        if name_lower in m:
            score = 100 + len(name_lower)
        else:
            item_tokens = _expand_tokens(it["name"])
            for tok in user_tokens:
                if tok in name_lower or any(tok in it_tok for it_tok in item_tokens):
                    score += 30
        if score > best_score:
            best_score = score
            best_item = it

    if best_item:
        name = best_item["name"]
        price_str = f" بـ {int(best_item['price']) if best_item.get('price') else '—'} جنيه" if best_item.get("price") else ""
        
        if best_item.get("stock_status") == "in_stock":
            if category == "gaming":
                return f"أيوه، {name} متاح فوري{price_str}! الدفع متاح عبر إنستاباي أو فودافون كاش. تحب نأكد الأوردر وتبعتلك تفاصيل التحويل؟ ⚡"
            elif category == "pharmacy":
                return f"أيوه، {name} متوفر حالياً في الصيدلية{price_str}. تحب أجهزهولك وتكتب رقمك وعنوانك للتوصيل؟ ✅"
            elif category == "restaurant":
                return f"بالتأكيد، {name} متوفر وجاهز للتحضير{price_str}! تحب تضيف أي إضافات تانية مع الطلب؟ 🍔"
            else:
                return f"متوفر حالياً: {name}{price_str}. أقدر أساعدك في إتمام الطلب؟"
        else:
            # Out of stock: check substitute
            sub = best_item.get("substitute")
            if sub:
                # Find if substitute is in stock
                sub_item = next((i for i in items if i["name"].lower() == sub.lower()), None)
                sub_price = f" بـ {int(sub_item['price'])} جنيه" if sub_item and sub_item.get("price") else ""
                return f"للأسف {name} ناقص حالياً، لكن البديل المتاح بنفس المادة الفعالة هو: **{sub}**{sub_price}. تحب أحجزهولك مكان الأصلي؟ 💊"
            return f"للأسف {name} غير متوفر حالياً في المخزون. هسجله عندي وأول ما يتوفر نبلغك على طول!"

    # Payment queries
    if any(k in m for k in ["انستاباي", "فودافون كاش", "instapay", "vodafone cash", "كاش", "طريقة الدفع"]):
        return "الدفع متاح عن طريق إنستاباي (InstaPay) أو المحافظ الإلكترونية فودافون كاش، وكمان الدفع عند الاستلام. تقدر تكتب رقمك وهنبعتلك تفاصيل الدفع فوراً! 📱"

    # Default general reply
    if category == "pharmacy":
        return "تقدر تسألني باسم أي دواء أو مستحضر تجميل للتأكد من التوفر والأسعار، أو اكتب رقمك لطلب روشتة دليفري! 🩺"
    elif category == "restaurant":
        return "تقدر تطلب من المنيو وتكتب رقمك وعنوانك في الرسالة وهيتم تسجيل الأوردر للدليفري فوراً! 🛵"
    elif category == "gaming":
        return "متاح كروت PSN، Steam، Xbox، وبطاقات فودافون كاش وإنستاباي. اكتب الكارت المحتاجه وهنبعتلك السعر والتفاصيل! 🕹️"
    return "شكراً لتواصلك معانا! اكتبلنا طلبك أو رقم تليفونك وهنرد عليك فوراً بكل التفاصيل المطلوبة. 🚀"


def _call_gemini_api(system_prompt: str, user_message: str) -> Optional[str]:
    """Calls Gemini API using standard REST endpoint with error isolation."""
    if not settings.GEMINI_API_KEY:
        return None
    
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
    headers = {"Content-Type": "application/json"}
    payload = {
        "contents": [
            {
                "role": "user",
                "parts": [
                    {"text": f"System Context:\n{system_prompt}\n\nCustomer Inquiry:\n{user_message}"}
                ]
            }
        ],
        "generationConfig": {
            "temperature": 0.4,
            "maxOutputTokens": 400
        }
    }
    try:
        res = requests.post(url, headers=headers, json=payload, timeout=8)
        if res.status_code == 200:
            data = res.json()
            candidates = data.get("candidates", [])
            if candidates:
                parts = candidates[0].get("content", {}).get("parts", [])
                if parts:
                    return parts[0].get("text", "").strip()
    except Exception as e:
        logger.warning("Gemini API call failed, falling back to rule engine: %s", e)
    return None


def generate_ai_reply(tenant_id: str, message: str) -> str:
    """
    Main AI Orchestrator:
    1. Fetches tenant & inventory
    2. Checks for order captures (Egyptian mobile numbers)
    3. Generates reply via Gemini Flash or Rule-Engine
    4. Logs conversation in DB
    """
    tenant = get_tenant(tenant_id) or {
        "id": tenant_id,
        "name": "tech.performance Demo",
        "category": "restaurant"
    }
    items = get_inventory(tenant_id)

    # Check for order capture
    captured_order = try_capture_order(tenant_id, message)

    reply: Optional[str] = None

    # Try Gemini if key is provided
    if settings.GEMINI_API_KEY:
        category = tenant.get("category", "other")
        base_persona = SECTOR_PERSONAS.get(category, SECTOR_PERSONAS["other"])
        
        # Build catalog summary for prompt
        catalog_summary = []
        for it in items[:100]:
            sub = f" (Substitute: {it['substitute']})" if it.get("substitute") else ""
            status = "In Stock" if it.get("stock_status") == "in_stock" else "OUT OF STOCK"
            price = f" - {it['price']} EGP" if it.get("price") else ""
            catalog_summary.append(f"- {it['name']}{price} [{status}]{sub}")
        catalog_text = "\n".join(catalog_summary)

        system_prompt = (
            f"You are the customer service AI bot for '{tenant.get('name', 'Business')}'.\n"
            f"{base_persona}\n\n"
            f"Here is your current live inventory/menu catalog:\n{catalog_text}\n\n"
            "Keep your reply friendly, concise (1-3 sentences), in natural Egyptian Arabic unless the user asked in English."
        )
        reply = _call_gemini_api(system_prompt, message)

    # If Gemini not configured or failed, use smart rule engine
    if not reply:
        reply = _build_rule_based_reply(tenant, items, message)

    # Append confirmation note if order was captured
    if captured_order:
        reply += f"\n\n تم تسجيل رقمك ({captured_order['phone']}) بنجاح! فريق العمل هيتواصل معاك للتأكيد."

    # Log in chat_logs
    try:
        log_chat_message(tenant_id, "user", message, "customer_inquiry")
        log_chat_message(tenant_id, "bot", reply, "bot_reply")
    except Exception as e:
        logger.error("Failed to log chat: %s", e)

    return reply
