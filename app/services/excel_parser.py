"""
Excel & CSV Parser Service
Safely parses uploaded spreadsheets (.xlsx, .xls, .csv) with multilingual header detection.
"""

import csv
import io
from pathlib import Path
from typing import List, Dict, Any, Tuple
import openpyxl


HEADER_SYNONYMS = {
    "name": [
        "name", "item", "item_name", "product", "medicine", "title",
        "اسم", "الصنف", "اسم الصنف", "الدواء", "اسم الدواء", "المنتج"
    ],
    "price": [
        "price", "cost", "egp", "rate", "amount",
        "سعر", "السعر", "سعر البيع", "القيمة"
    ],
    "stock_status": [
        "stock", "status", "availability", "in_stock", "stock_status",
        "حالة", "الحالة", "المخزون", "حالة الصنف", "التوفر"
    ],
    "substitute": [
        "substitute", "alternative", "replacement",
        "بديل", "البديل", "بديل الدواء", "البدائل"
    ],
    "extra": [
        "extra", "category", "platform", "sku", "notes", "description",
        "تصنيف", "القسم", "المنصة", "ملاحظات", "الوصف"
    ]
}


def _normalize_string(val: Any) -> str:
    if val is None:
        return ""
    return str(val).strip()


def _normalize_header(header: str) -> str:
    cleaned = _normalize_string(header).lower().replace("_", "").replace(" ", "").replace("-", "")
    for canonical, synonyms in HEADER_SYNONYMS.items():
        for syn in synonyms:
            clean_syn = syn.lower().replace("_", "").replace(" ", "").replace("-", "")
            if clean_syn in cleaned or cleaned in clean_syn:
                return canonical
    return "extra"


def _parse_stock_status(val: Any) -> str:
    s = _normalize_string(val).lower()
    if s in ["out_of_stock", "out of stock", "غير متوفر", "ناقص", "0", "false", "no", "لا", "منتهي"]:
        return "out_of_stock"
    return "in_stock"


def parse_csv_content(content_bytes: bytes) -> List[Dict[str, Any]]:
    """Parses raw CSV bytes with auto-encoding detection (UTF-8 / CP1256 / ISO-8859-1)."""
    text = ""
    for enc in ["utf-8-sig", "utf-8", "windows-1256", "iso-8859-1"]:
        try:
            text = content_bytes.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    
    if not text:
        text = content_bytes.decode("utf-8", errors="ignore")

    reader = csv.reader(io.StringIO(text))
    rows = list(reader)
    if not rows:
        return []

    raw_headers = rows[0]
    col_mapping = [_normalize_header(h) for h in raw_headers]

    items = []
    for r in rows[1:]:
        if not any(cell.strip() for cell in r):
            continue
        item: Dict[str, Any] = {"name": "", "price": None, "stock_status": "in_stock", "substitute": "", "extra": ""}
        for idx, cell in enumerate(r):
            if idx >= len(col_mapping):
                break
            field = col_mapping[idx]
            val = cell.strip()
            if field == "name":
                item["name"] = val
            elif field == "price":
                try:
                    cleaned_price = "".join(c for c in val if c.isdigit() or c in ".-")
                    item["price"] = float(cleaned_price) if cleaned_price else None
                except ValueError:
                    item["price"] = None
            elif field == "stock_status":
                item["stock_status"] = _parse_stock_status(val)
            elif field == "substitute":
                item["substitute"] = val
            elif field == "extra":
                item["extra"] = val

        if item["name"]:
            items.append(item)
    return items


def parse_excel_content(content_bytes: bytes) -> List[Dict[str, Any]]:
    """Parses Excel bytes (.xlsx)."""
    wb = openpyxl.load_workbook(filename=io.BytesIO(content_bytes), data_only=True)
    sheet = wb.active
    rows = list(sheet.iter_rows(values_only=True))
    if not rows:
        return []

    raw_headers = rows[0]
    col_mapping = [_normalize_header(str(h or "")) for h in raw_headers]

    items = []
    for r in rows[1:]:
        if not r or not any(r):
            continue
        item: Dict[str, Any] = {"name": "", "price": None, "stock_status": "in_stock", "substitute": "", "extra": ""}
        for idx, val in enumerate(r):
            if idx >= len(col_mapping):
                break
            field = col_mapping[idx]
            if field == "name":
                item["name"] = _normalize_string(val)
            elif field == "price":
                try:
                    item["price"] = float(val) if val is not None else None
                except (ValueError, TypeError):
                    item["price"] = None
            elif field == "stock_status":
                item["stock_status"] = _parse_stock_status(val)
            elif field == "substitute":
                item["substitute"] = _normalize_string(val)
            elif field == "extra":
                item["extra"] = _normalize_string(val)

        if item["name"]:
            items.append(item)
    return items


def parse_inventory_file(filename: str, content: bytes) -> List[Dict[str, Any]]:
    """Entrypoint: chooses CSV or Excel parser based on extension."""
    ext = Path(filename).suffix.lower()
    if ext == ".csv":
        return parse_csv_content(content)
    elif ext in [".xlsx", ".xls"]:
        return parse_excel_content(content)
    else:
        raise ValueError(f"Unsupported file format: {ext}. Please upload .xlsx, .xls, or .csv")
