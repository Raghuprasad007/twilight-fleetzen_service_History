import os
import csv
import nest_asyncio
import asyncio
import requests
from datetime import datetime, timedelta
from bs4 import BeautifulSoup
from dotenv import load_dotenv
from email.message import EmailMessage
import smtplib
from playwright.async_api import async_playwright

load_dotenv()
nest_asyncio.apply()

EMAIL = os.getenv("EMAIL_USERNAME")
PASSWORD = os.getenv("EMAIL_PASSWORD")
BUS_CONTACT = os.getenv("BUS_PROVIDER_CONTACT")
BUS_PASSWORD = os.getenv("BUS_PROVIDER_PASSWORD")

YESTERDAY = (datetime.now() - timedelta(days=2)).strftime("%d-%m-%Y")

# Dictionary of service IDs and names
SERVICES = {
    "659": "659 - Bangalore-Hyderabad | Sivapurna Mobility | 08:55 PM",
    "1046": "1046 - Bangalore-Hyderabad | Sivapurna Mobility | 08:00 PM",
    "636": "636 - Bangalore-Hyderabad | Sivapurna Mobility | 10:40 PM",
    "1372": "1372 - Eluru-Hyderabad | Sivapurna Mobility | 10:30 PM",
    "1474": "1474 - Eluru-Hyderabad | Sivapurna Mobility | 10:45 PM",
    "475": "475 - Goa-Hyderabad | Sivapurna Mobility | 04:10 PM",
    "1219": "1219 - Guntur-Hyderabad | Sivapurna Mobility | 10:20 PM",
    "672": "672 - Guntur-Hyderabad | Sivapurna Mobility | 10:45 PM",
    "1047": "1047 - Hyderabad-Bangalore | Sivapurna Mobility | 09:40 PM",
    "660": "660 - Hyderabad-Bangalore | Sivapurna Mobility | 07:55 PM",
    "637": "637 - Hyderabad-Bangalore | Sivapurna Mobility | 08:30 PM",
    "1371": "1371 - Hyderabad-Eluru | Sivapurna Mobility | 10:50 PM",
    "1473": "1473 - Hyderabad-Eluru | Sivapurna Mobility | 11:10 PM",
    "474": "474 - Hyderabad-Goa | Sivapurna Mobility | 06:35 PM",
    "1218": "1218 - Hyderabad-Guntur | Sivapurna Mobility | 10:35 PM",
    "673": "673 - Hyderabad-Guntur | Sivapurna Mobility | 11:00 PM",
    "1369": "1369 - Hyderabad-Mumbai | Sivapurna Mobility | 07:45 PM",
    "1141": "1141 - Hyderabad-Nagpur | Sivapurna Mobility | 10:50 PM",
    "889": "889 - Hyderabad-Nagpur | Sivapurna Mobility | 11:00 PM",
    "976": "976 - Hyderabad-Pune | Sivapurna Mobility | 10:30 PM",
    "771": "771 - Hyderabad-Pune | Sivapurna Mobility | 09:55 PM",
    "980": "980 - Hyderabad-Tirupati | Sivapurna Mobility | 08:20 PM",
    "708": "708 - Hyderabad-Tirupati | Sivapurna Mobility | 08:50 PM",
    "956": "956 - Hyderabad-Vijayawada | Sivapurna Mobility | 11:40 PM",
    "1370": "1370 - Mumbai-Hyderabad | Sivapurna Mobility | 04:50 PM",
    "1142": "1142 - Nagpur-Hyderabad | Sivapurna Mobility | 08:30 PM",
    "890": "890 - Nagpur-Hyderabad | Sivapurna Mobility | 09:15 PM",
    "974": "974 - Pune-Hyderabad | Sivapurna Mobility | 07:45 PM",
    "772": "772 - Pune-Hyderabad | Sivapurna Mobility | 10:30 PM",
    "981": "981 - Tirupati-Hyderabad | Sivapurna Mobility | 09:00 PM",
    "709": "709 - Tirupati-Hyderabad | Sivapurna Mobility | 09:15 PM",
    "957": "957 - Vijayawada-Hyderabad | Sivapurna Mobility | 11:50 PM"
}

def extract_delay(html: str) -> str:
    soup = BeautifulSoup(html, 'html.parser')
    marker_td = soup.find("td", string="Commutative distance covered by bus")
    if not marker_td:
        return "Marker row not found"
    marker_tr = marker_td.find_parent("tr")
    previous_trs = [marker_tr.find_previous_sibling("tr") for _ in range(2)]
    delay_cell = previous_trs[-1].find_all("td")[-1]
    for line in delay_cell.get("title", "").splitlines():
        if "Delay:" in line:
            return line.split("Delay:")[-1].strip()
    return "Delay info not found"

def save_to_csv(data, filename):
    with open(filename, mode='w', newline='') as file:
        writer = csv.DictWriter(file, fieldnames=["service_id", "service_name", "delay"])
        writer.writeheader()
        writer.writerows(data)
    print(f"✅ CSV saved: {filename}")

def send_email(csv_file, subject, to_emails, cc_emails=None):
    msg = EmailMessage()
    msg['Subject'] = subject
    msg['From'] = EMAIL
    msg['To'] = ", ".join(to_emails)

    if cc_emails:
        msg['Cc'] = ", ".join(cc_emails)

    msg.set_content('Attached is the delay summary report.')

    with open(csv_file, 'rb') as f:
        msg.add_attachment(f.read(), maintype='application', subtype='csv', filename=os.path.basename(csv_file))

    recipients = to_emails + (cc_emails if cc_emails else [])

    with smtplib.SMTP_SSL('smtp.gmail.com', 465) as smtp:
        smtp.login(EMAIL, PASSWORD)
        smtp.send_message(msg, to_addrs=recipients)

    print(f"📧 Email sent to {', '.join(recipients)}")

async def fetch_report():
    summary = []

    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context()
        page = await context.new_page()

        # Login
        await page.goto("https://ops-partners.intrcity.com/bus_providers/sign_in")
        await page.fill("#bus_provider_contact", BUS_CONTACT)
        await page.fill("#bus_provider_password", BUS_PASSWORD)
        await page.click('input[type="submit"]')
        await page.wait_for_url("https://ops-partners.intrcity.com/dashboard/index", timeout=10000)
        print("✅ Logged in")

        # Navigate to report
        await page.wait_for_selector('a[href*="/schedule-report?token="]', state="attached")
        token_url = await page.get_attribute('a[href*="/schedule-report?token="]', "href")
        print("🧩 Token URL:", token_url)

        await page.goto(token_url)
        csrf_token = BeautifulSoup(await page.content(), "html.parser").find("meta", attrs={"name": "csrf-token"})["content"]

        # Setup session with cookies
        session = requests.Session()
        for cookie in await context.cookies():
            session.cookies.set(cookie['name'], cookie['value'])

        headers = {
            "x-csrf-token": csrf_token,
            "x-requested-with": "XMLHttpRequest",
            "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
            "referer": token_url,
            "origin": "https://ops-partners-reports.intrcity.com"
        }

        # Fetch data per service
        for service_id, service_name in SERVICES.items():
            data = {
                "utf8": "✓",
                "from_date": YESTERDAY,
                "to_date": YESTERDAY,
                "bus_service_id": service_id,
                "commit": "Search"
            }
            try:
                resp = session.post("https://ops-partners-reports.intrcity.com/schedule-report", headers=headers, data=data)
                delay = extract_delay(resp.text)
            except Exception as e:
                delay = f"Error: {str(e)}"
            summary.append({"service_id": service_id, "service_name": service_name, "delay": delay})
            print(f"✅ {service_id}: {delay}")

        await browser.close()

    return summary

def main():
    filename = f"delay_summary_{YESTERDAY}.csv"
    asyncio.run(fetch_and_process(filename))

async def fetch_and_process(filename):
    report = await fetch_report()
    save_to_csv(report, filename)
    send_email(
        csv_file=filename,
        subject=f"Daily Bus Delay Summary for {YESTERDAY}",
        to_emails=["anilmukkoti@gmail.com", "bspn96@gmail.com", "saanwra5090@gmail.com", "kattamanchipurna@gmail.com", "udaykanna318@gmail.com", "anudeepmukkoti@gmail.com", "venkykavali3@gmail.com"],
        cc_emails=["ops.twilight@gmail.com"]
    )

if __name__ == "__main__":
    main()
