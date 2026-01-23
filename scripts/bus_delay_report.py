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
ALL_CSV_FILES = []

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

# --- Extract delay value ---
def extract_delay(html: str) -> str:
    soup = BeautifulSoup(html, 'html.parser')
    marker_td = soup.find("td", string="Commutative distance covered by bus")
    if not marker_td:
        return "Marker row not found"
    marker_tr = marker_td.find_parent("tr")
    previous_trs = []
    current = marker_tr.find_previous_sibling("tr")
    while current and len(previous_trs) < 2:
        previous_trs.append(current)
        current = current.find_previous_sibling("tr")
    if len(previous_trs) < 2:
        return "Not enough data rows found"
    delay_cell = previous_trs[1].find_all("td")[-1]
    title_attr = delay_cell.get("title", "")
    for line in title_attr.splitlines():
        if "Delay:" in line:
            return line.split("Delay:")[-1].strip()
    return "Delay info not found"

# --- Extract detailed data ---
def extract_detailed_rows(html: str):
    soup = BeautifulSoup(html, 'html.parser')
    table = soup.find("table")
    if not table:
        return []

    rows = []
    tbody = table.find("tbody")
    if not tbody:
        return []

    for tr in tbody.find_all("tr"):
        tds = tr.find_all("td")
        if len(tds) < 7:
            continue

        gps_info = tds[6].get("title", "")
        gps_time = delay = ""
        for line in gps_info.splitlines():
            if "GPS:" in line:
                gps_time = line.split("GPS:")[-1].strip()
            if "Delay:" in line:
                delay = line.split("Delay:")[-1].strip()

        rows.append({
            "Sr No": tds[0].text.strip(),
            "City Name": tds[1].text.strip(),
            "Point Name": tds[2].text.strip(),
            "Address": tds[2].get("title", "").strip(),
            "Point Type": tds[3].text.strip(),
            "Sch Time": tds[4].text.strip(),
            "GPS Time": gps_time,
            "Delay": delay
        })

    return rows

# --- Save detailed CSV ---
def save_detailed_csv(service_id, data_rows):
    filename = f"service_{service_id}_{YESTERDAY}.csv"
    with open(filename, mode='w', newline='') as file:
        writer = csv.DictWriter(file, fieldnames=[
            "Sr No", "City Name", "Point Name", "Address",
            "Point Type", "Sch Time", "GPS Time", "Delay"])
        writer.writeheader()
        writer.writerows(data_rows)
    print(f"📄 Saved: {filename}")
    ALL_CSV_FILES.append(filename)

# --- Save summary ---
def save_summary(summary):
    filename = f"delay_summary_{YESTERDAY}.csv"
    with open(filename, mode='w', newline='') as file:
        writer = csv.DictWriter(file, fieldnames=["service_id", "service_name", "delay"])
        writer.writeheader()
        writer.writerows(summary)
    print(f"✅ Summary saved: {filename}")
    ALL_CSV_FILES.append(filename)

# --- Send Email ---
def send_email_with_multiple_attachments(subject, to_emails, from_email, app_password, attachment_files):
    msg = EmailMessage()
    msg['Subject'] = subject
    msg['From'] = from_email
    msg['To'] = ', '.join(to_emails)
    msg.set_content("Attached are the delay reports for the services.")

    for file_path in attachment_files:
        with open(file_path, 'rb') as f:
            msg.add_attachment(f.read(), maintype='application', subtype='csv', filename=os.path.basename(file_path))

    with smtplib.SMTP_SSL('smtp.gmail.com', 465) as smtp:
        smtp.login(from_email, app_password)
        smtp.send_message(msg)
    print(f"📧 Email sent to {to_emails}")

# --- Main runner ---
async def fetch_delays():
    summary = []
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context()
        page = await context.new_page()

        await page.goto("https://ops-partners.intrcity.com/bus_providers/sign_in")
        await page.fill("#bus_provider_contact", BUS_CONTACT)
        await page.fill("#bus_provider_password", BUS_PASSWORD)
        await page.click('input[type="submit"]')
        await page.wait_for_url("https://ops-partners.intrcity.com/dashboard/index", timeout=10000)
        print("✅ Logged in")

        await page.wait_for_selector('a[href*="/schedule-report?token="]', state="attached")
        token_url = await page.get_attribute('a[href*="/schedule-report?token="]', "href")
        await page.goto(token_url)
        content = await page.content()
        csrf_token = BeautifulSoup(content, "html.parser").find("meta", {"name": "csrf-token"})["content"]

        cookies = await context.cookies()
        session = requests.Session()
        for c in cookies:
            session.cookies.set(c['name'], c['value'])

        headers = {
            "x-csrf-token": csrf_token,
            "x-requested-with": "XMLHttpRequest",
            "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
            "referer": token_url,
            "origin": "https://ops-partners-reports.intrcity.com"
        }

        for sid, sname in SERVICES.items():
            data = {
                "utf8": "✓",
                "from_date": YESTERDAY,
                "to_date": YESTERDAY,
                "bus_service_id": sid,
                "commit": "Search"
            }
            try:
                res = session.post("https://ops-partners-reports.intrcity.com/schedule-report", headers=headers, data=data)
                html = res.text
                delay = extract_delay(html)
                rows = extract_detailed_rows(html)
                save_detailed_csv(sid, rows)
            except Exception as e:
                delay = f"Error: {str(e)}"
            summary.append({"service_id": sid, "service_name": sname, "delay": delay})

        await browser.close()
        save_summary(summary)
        send_email_with_multiple_attachments(
            subject=f"Daily Bus Delay Reports - {YESTERDAY}",
            to_emails=["ops.twilight@gmail.com", "anilmukkoti@gmail.com", "bspn96@gmail.com", "saanwra5090@gmail.com",
                       "kattamanchipurna@gmail.com", "udaykanna318@gmail.com", "anudeepmukkoti@gmail.com", "venkykavali3@gmail.com"],
            from_email="ops.twilight@gmail.com",
            app_password="ctrizoiptdhrcnjg",
            attachment_files=ALL_CSV_FILES or []
        )

def main():
    asyncio.run(fetch_delays())

if __name__ == "__main__":
    main()
