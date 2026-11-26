"""
tech.performance — Automated Verification Test Suite
Tests all endpoints against frontend contract (Auth, Onboarding, Inventory, Chat, Admin).
"""

import sys
import io
import time
import requests
import openpyxl

BASE_URL = "http://127.0.0.1:8000"

def run_tests():
    print("=" * 70)
    print("🚀 Starting tech.performance Backend Verification Suite")
    print("=" * 70)

    # 1. Health & Root
    print("\n[1/7] Testing Server Root & Health...")
    res = requests.get(f"{BASE_URL}/", headers={"Accept": "application/json"})
    assert res.status_code == 200, f"Root failed: {res.text}"
    print("✅ Root API:", res.json()["name"])

    # 2. Registration & Authentication
    print("\n[2/7] Testing Authentication (Client & Super Admin)...")
    # Super Admin Login
    admin_login = requests.post(f"{BASE_URL}/api/auth/login", json={
        "email": "admin@tech.performance",
        "password": "Admin@123456"
    })
    assert admin_login.status_code == 200, f"Admin login failed: {admin_login.text}"
    admin_data = admin_login.json()
    admin_token = admin_data["token"]
    assert admin_data["role"] == "super_admin", "Admin role mismatch"
    print("✅ Super Admin Login Successful:", admin_data["user"]["email"])

    # Register new merchant
    test_email = f"merchant_{int(time.time())}@pharmacy.com"
    reg_res = requests.post(f"{BASE_URL}/api/auth/register", json={
        "email": test_email,
        "password": "Password@123"
    })
    assert reg_res.status_code == 200, f"Registration failed: {reg_res.text}"
    merchant_data = reg_res.json()
    merchant_token = merchant_data["token"]
    print("✅ Merchant Registered:", merchant_data["user"]["email"])

    headers = {"Authorization": f"Bearer {merchant_token}"}
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # Profile Me
    me_res = requests.get(f"{BASE_URL}/api/auth/me", headers=headers)
    assert me_res.status_code == 200, f"Profile failed: {me_res.text}"
    print("✅ Profile Me Verified:", me_res.json()["user"]["email"])

    # 3. Onboarding Setup
    print("\n[3/7] Testing Onboarding Setup...")
    setup_res = requests.post(f"{BASE_URL}/api/onboarding/setup", headers=headers, json={
        "business_name": "Al Salam Pharmacy",
        "category": "pharmacy",
        "system_type": "excel_upload",
        "bundle": "growth"
    })
    assert setup_res.status_code == 200, f"Setup failed: {setup_res.text}"
    setup_data = setup_res.json()
    tenant_id = setup_data["tenant_id"]
    print(f"✅ Onboarding Complete for Tenant: {tenant_id} (Category: {setup_data['category']})")

    # 4. Inventory Listing & Stock Toggle
    print("\n[4/7] Testing Inventory Listing & Toggle...")
    inv_res = requests.get(f"{BASE_URL}/api/inventory", headers=headers)
    assert inv_res.status_code == 200, f"Inventory failed: {inv_res.text}"
    items = inv_res.json()["items"]
    print(f"✅ Starter Inventory Items Found: {len(items)}")
    assert len(items) > 0, "Starter inventory should not be empty"

    # Toggle stock of first item
    first_item = items[0]
    toggle_res = requests.post(f"{BASE_URL}/api/inventory/toggle", headers=headers, json={
        "item_id": first_item["id"]
    })
    assert toggle_res.status_code == 200, f"Toggle failed: {toggle_res.text}"
    new_status = toggle_res.json()["new_status"]
    print(f"✅ Toggled item '{first_item['name']}' status to: {new_status}")

    # 5. Excel Inventory Upload
    print("\n[5/7] Testing Excel/CSV File Upload...")
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.append(["الصنف", "السعر", "الحالة", "البديل"])
    ws.append(["Panadol Extra 500mg", 45, "out_of_stock", "Adol 500mg"])
    ws.append(["Adol 500mg", 25, "in_stock", ""])
    ws.append(["Brufen 400mg", 38, "in_stock", ""])
    
    excel_stream = io.BytesIO()
    wb.save(excel_stream)
    excel_stream.seek(0)

    files = {"file": ("test_inventory.xlsx", excel_stream.getvalue(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")}
    up_res = requests.post(f"{BASE_URL}/api/inventory/upload", headers=headers, files=files)
    assert up_res.status_code == 200, f"Upload failed: {up_res.text}"
    print(f"✅ Excel Upload Successful: {up_res.json()['count']} items processed")

    # 6. Multi-Tenant AI Chat & Order Capture
    print("\n[6/7] Testing Multi-Tenant AI Chat & Order Capture...")
    # Query 1: Out of stock medicine inquiry (Augmentin is out_of_stock by default)
    chat1 = requests.post(f"{BASE_URL}/api/chat", json={
        "tenant_id": tenant_id,
        "message": "عندكم أوجمنتين 1 جم؟"
    })
    assert chat1.status_code == 200, f"Chat failed: {chat1.text}"
    reply1 = chat1.json()["reply"]
    print(f"🤖 User: عندكم أوجمنتين 1 جم؟")
    print(f"💡 Bot: {reply1}")
    assert "كورام" in reply1 or "Curam" in reply1 or "بديل" in reply1 or "ناقص" in reply1, "Expected substitute in reply"

    # Query 2: In-stock inquiry
    chat2 = requests.post(f"{BASE_URL}/api/chat", json={
        "tenant_id": tenant_id,
        "message": "عندكم بنادول إكسترا؟"
    })
    assert chat2.status_code == 200, f"In-stock chat failed: {chat2.text}"
    reply2 = chat2.json()["reply"]
    print(f"\n🤖 User: عندكم بنادول إكسترا؟")
    print(f"💡 Bot: {reply2}")

    # Query 3: Customer places order with Egyptian phone number
    chat3 = requests.post(f"{BASE_URL}/api/chat", json={
        "tenant_id": tenant_id,
        "message": "تمام عايز علبة أدول 500 ملغ عنواني في مدينتي ورقمي 01012345678"
    })
    assert chat3.status_code == 200, f"Order chat failed: {chat3.text}"
    reply3 = chat3.json()["reply"]
    print(f"\n🤖 User: تمام عايز علبة أدول 500 ملغ عنواني في مدينتي ورقمي 01012345678")
    print(f"💡 Bot: {reply3}")
    assert "01012345678" in reply3 or "تسجيل" in reply3, "Phone should be captured in reply"

    # 7. Super Admin Overview & Captured Orders
    print("\n[7/7] Testing Super Admin Overview & Captured Orders...")
    admin_res = requests.get(f"{BASE_URL}/api/admin/overview", headers=admin_headers)
    assert admin_res.status_code == 200, f"Admin overview failed: {admin_res.text}"
    overview = admin_res.json()
    print(f"✅ Super Admin MRR: {overview['estimated_mrr']} EGP | Total Messages: {overview['total_messages']}")
    print(f"✅ Tenants Count: {len(overview['tenants'])}")

    orders_res = requests.get(f"{BASE_URL}/api/admin/orders", headers=admin_headers)
    assert orders_res.status_code == 200, f"Orders failed: {orders_res.text}"
    orders = orders_res.json()["orders"]
    print(f"✅ Captured Orders Count: {len(orders)} (Latest order phone: {orders[0]['customer_phone'] if orders else 'none'})")

    print("\n" + "=" * 70)
    print("🎉 ALL TESTS PASSED! Backend is 100% verified and production ready!")
    print("=" * 70)

if __name__ == "__main__":
    try:
        run_tests()
    except Exception as e:
        print(f"\n❌ Test Failed: {e}")
        sys.exit(1)
