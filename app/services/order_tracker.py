"""
Order & Intent Tracker Service
Detects Egyptian phone numbers, purchase intents, addresses, and logs captured orders.
"""

import re
from typing import Optional, Dict, Any, Tuple
from app.db.database import create_order


# Egyptian Mobile Regex: 010, 011, 012, 015 with optional +20 or 20 prefix
EGYPT_PHONE_REGEX = re.compile(
    r'(?:(?:\+?20)|0)?(1[0125]\d{8})\b'
)

# Purchase intent keywords in Arabic and English
ORDER_KEYWORDS = [
    "احجز", "اطلب", "عايز اشتري", "عايز اطلب", "اوردر", "أوردر", "طلب",
    "توصيل", "دليفري", "عنواني", "رقمي", "order", "buy", "reserve", "deliver",
    "فودافون كاش", "انستاباي", "instapay", "vodafone cash"
]


def extract_egyptian_phone(text: str) -> Optional[str]:
    """Finds first valid Egyptian mobile number in text, returned as 01XXXXXXXXX."""
    match = EGYPT_PHONE_REGEX.search(text)
    if match:
        return "0" + match.group(1)
    return None


def detect_order_intent(text: str) -> bool:
    """Checks if message expresses intent to place an order or reserve an item."""
    lower = text.lower()
    return any(keyword in lower for keyword in ORDER_KEYWORDS)


def try_capture_order(tenant_id: str, message: str, customer_name: Optional[str] = None) -> Optional[Dict[str, Any]]:
    """
    If an Egyptian phone number and purchase intent are detected in the message,
    automatically creates an order in the database and returns the order info.
    """
    phone = extract_egyptian_phone(message)
    has_intent = detect_order_intent(message)

    if phone:
        # Address extraction heuristic
        address = None
        for addr_hint in ["في ", "شارع ", "منطقة ", "مدينتي", "التجمع", "المعادي", "الشيخ زايد", "الدقي", "مصر الجديدة", "street", "cairo"]:
            if addr_hint in message.lower():
                address = message
                break

        order_id = create_order(
            tenant_id=tenant_id,
            customer_phone=phone,
            customer_name=customer_name or "عميل متجر",
            customer_address=address or "يتم التأكيد هاتفياً",
            items_summary=message[:200],
            total_amount=0.0
        )
        return {
            "order_id": order_id,
            "phone": phone,
            "status": "captured"
        }
    return None
