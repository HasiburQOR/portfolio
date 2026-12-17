/**
 * How each project works, written from its code and documents.
 * Copied into the knowledge base on first run; after that, edit them in /admin.
 * Keep out: internal addresses, logins, customer or staff details, phone numbers.
 */
export const notes: Record<string, string> = {
  'omnichannel-chatbot': `Why it exists: customers ask the same questions on Instagram, Messenger, WhatsApp and the website. One shared brain answers all four, so staff keep one set of facts up to date.

How a message is handled: the channel sends it to the app, which checks the signature, confirms receipt at once and queues the real work. Fixed rules run first, such as a set reply outside office hours. If no rule applies, the app searches the company's knowledge for the most relevant pieces and gives them to the AI model with the recent chat.

Memory: the last 50 messages go with every reply. A short summary of lasting facts about each customer is rewritten every 10 customer messages, so a person who returns weeks later is still remembered.

Many companies: each company has its own channels, knowledge, rules, bot name and team. Each can also choose which customer details the bot should collect, and have them sent to another system automatically.

Staff inbox: people can watch chats live, take over from the bot and hand back. The inbox can be embedded inside another admin panel, and the Surfing Online ISP portal uses it that way.

Decisions: PostgreSQL stores both the data and the AI search index, so there is no separate vector database. The embedding model runs locally and costs nothing per message. AI providers are swapped from the dashboard, with no code change. Keys and tokens are encrypted. The project has about 300 automated tests.`,

  'textile-erp': `Why it exists: a textile buying house sources goods in Bangladesh for buyers overseas. Every cost on the way has to be recorded, charged correctly and explained to the buyer.

Structure: a buyer can have many purchase orders. Every product, cost, packing list and invoice belongs to exactly one order.

Buyer wallet: a buyer sends money up front and it is recorded as a top-up. Each cost entered anywhere in the system is then taken from that wallet automatically. Every line shows the amount in both currencies and keeps the exchange rate used at that moment, so a later rate change never rewrites history. A negative balance raises an alert.

Invoices are kept separate from the wallet, because money held and money billed are different things. An order can be charged in three ways: a percentage of the purchase, a fixed amount per piece, or costs plus commission. Invoices go through approval and export to PDF or Excel, in English or Georgian.

Buyer portal: buyers sign in to a read-only view of their own orders, documents, invoices and wallet. Every request is limited to that buyer's data.

Daily use: products are registered with colours, sizes and quantities. Packing lists work out cartons, weight and volume. QR labels open the right item from a phone. Seven roles each see only the screens they need, and an audit log records who changed what. The project has about 290 automated tests.`,

  'whatsapp-auto-reply': `Why it exists: one WhatsApp number receives more messages than one person can answer. This app lets a team share the number while an AI handles the routine questions.

How it works: it runs through WhatsApp Web in a managed browser, linked by QR code like any other device. The bot only ever replies and never starts a conversation. Keyword rules answer first. If none match, it searches its knowledge and asks an AI model, moving to another provider if one fails.

Safety first: if anything about a chat is uncertain, such as who sent the message or how old it is, the message is saved but the bot will not answer. Replies follow hourly and daily limits, office hours and natural typing delays.

Handing over to people: abuse, bookings, complaints, requests for a person, missed calls, voice notes and files all go to staff.

Team features: staff reply from a WhatsApp-style page with their own names shown. Voice and video calls can be answered in the browser, and teammates can listen in. A report ranks the questions the bot could not answer. Knowledge can be imported from PDF, Word, CSV or text files.

Accounts: each user has a separate WhatsApp connection, chats, rules and AI keys. Passwords are hashed and keys are encrypted. The project has about 200 automated tests.`,

  'surfing-online-isp': `Three parts share one app and one database: the public website, a customer support portal, and the admin panel.

Website: staff edit packages, offers, services, banners, common questions and page text without a developer. The coverage page shows a street map with a circle for each area served. Offers disappear by themselves after their end date.

Support: customers sign in with an ID and password issued by the company. They raise tickets, reply, close them, and can reopen one within seven days. Staff can add internal notes that customers never see.

New connections: requests from the website or from the AI chatbot land in one list and move from new to contacted, scheduled and connected. The chatbot's live inbox opens inside the admin panel.

Stock: devices and tools are tracked one by one, by serial number or MAC address. Cable and connectors are tracked by quantity. The app knows which employee holds what, flags tools that are overdue, and works out depreciation.

Money: a colour-coded calendar records income and costs across cash, bank, bKash and Nagad. Salaries and stock purchases appear in it automatically. Monthly reports show profit, cash flow and cost per customer, and a closed month is locked.

Access: owner, accountant, store keeper and support each open only their own sections, and changes are written to an activity log.`,

  'cold-email-platform': `Why it exists: paid outreach tools charge by the seat. This one is self-hosted and sends through the company's own Google mailboxes.

Campaigns: a sequence is drawn as connected cards for emails, waits and conditions, such as "clicked a link?" with a yes and a no path. Follow-ups go out in the same email thread and stop when the person replies.

Reading the inbox: the app notices replies, bounces and out-of-office messages. An out-of-office reply does not stop a sequence. Clicks made within two minutes of delivery are ignored, because those usually come from a company's link scanner and not a person.

Protecting the sender: each mailbox has its own daily limit and sending hours, with a gap between emails. Campaigns can include an unsubscribe link. An address that bounces for one user goes on a company-wide list, so nobody else writes to it by accident.

Mailboxes connect with Google sign-in or an app password, stored encrypted. Each user sees only their own contacts, templates and campaigns. Open tracking is treated as an estimate, because some mail apps load images without the person reading. The project has close to 500 automated tests.`,

  'binomar-3d': `The idea: the website is a place, not a page. Each company in the group is a building in a mountain village. Hover for a short card, or click and the camera flies into the building before its page opens.

The scene: it opens at night with the Milky Way, aurora, meteors, lit windows, fireflies and moving car headlights. One button fades everything to daytime. The main company buildings were modelled in Blender for this site, and models are compressed so they load faster.

How it is built: plain JavaScript and Three.js with no build step, so it runs on simple static hosting. One number controls day and night for the sky, lamps, windows and traffic, so nothing snaps from one state to the other. One height function places the roads, trees and buildings, so nothing floats.

Speed: the site checks how capable the device is and draws a lighter or fuller scene. Phones get a wider view, touch controls and a mobile menu.

Content: companies come from one data file, and a new entry becomes a new building on the next free plot. Support for the Sanity CMS is built in but optional. The contact form looks like a postcard and is sent by a small mail service.`,

  'hr-crm': `What it covers: employees, attendance, payroll, leave, tasks, reminders, expenses, purchase requests, equipment, reports and backups in one system.

Attendance: check-in uses the server's clock, so changing the time on a phone has no effect. A missed deadline locks the day until an admin unlocks it.

Leave and expenses: employees attach supporting documents to leave requests, and only the right roles can open them. Expenses have 17 categories with approval, plus Excel import and export.

Equipment: the system records what is in stock, who holds it and every hand-out and return, with low-stock alerts. Items can be uploaded in bulk from an Excel template, and each row is checked with a clear error message.

Control: permissions are set for each role, module and action. An activity log shows who did what and when. Backups are made with one click, and any of them can be restored.

Reports are made as Excel files on the server, including one workbook for a single employee with a tab for each area.`,

  'traveldoor-connect': `Why it exists: at trade events, visitors need to book meetings quickly, and many will not create an account just to do that.

For visitors: open a link, choose a host and a time, and book. A private link in the email lets them reschedule or cancel. Emails show the time in the visitor's own time zone and include a calendar invite. Online meetings have a join page with a countdown.

For staff: they create an event, add hosts and generate a whole day of time slots at once, including breaks and gaps. If a host is removed, their bookings are flagged for attention and not lost. Bookings can be searched, filtered and exported.

Reliability: double bookings are refused, and a cancelled slot opens again straight away. Reminders go out 24 hours, 1 hour and 15 minutes before, with retries if sending fails. The dashboard warns staff if email or reminders are not running.

An event is either online or in person, never a mix. That rule keeps an address out of a video meeting and a link out of a physical one. The project follows a written SRS and BRD and has about 280 automated tests.`,

  'email-finder': `Why it exists: finding a company's email by hand means opening a search, reading the results and copying an address into a sheet, hundreds of times.

How it searches: it checks the company website first, then Google, then searches the exact company name if the first results are unclear.

Accuracy rules: an address counts as verified only when there is proof, such as a matching company name, phone number, city or website domain. "bestmoroccoadventures.com" is not accepted for a company called "Best Travel Morocco". Domains that do not exist are dropped. If nothing can be proven, the best guess goes in a separate column marked as unverified.

Everyday use: it is a Windows app with the browser included, so staff install nothing. The original spreadsheet is never changed, and a stopped run continues where it left off. Searches are paced, and if Google shows a CAPTCHA, the app waits for a person to solve it.`,

  'contact-harvester': `Why it exists: a sales team has a spreadsheet of company websites and needs the public contact details from each one.

How it searches a site: it reads the homepage, then follows the site's own contact and about links in several languages. It picks up email links, structured data, visible text and addresses written as "name at domain dot com". If the pages have no email, it reads up to two linked PDF brochures.

Second chances: slow sites are retried gently, sites built with JavaScript are opened in a real browser, and for dead sites it checks the last archived copy. An archived address is kept only if it can still receive mail.

Good manners: it obeys robots.txt. If a site says no to automated visits, it is marked as blocked and left alone.

Clear results: every row gets a plain status, such as found, no email but has a contact form, parked page, or website does not exist, and shows the page where the email was found. The original logic is covered by 34 automated tests, and it ships as a Windows program.`,

  'telegram-checker': `How it works: put an Excel file with phone numbers in a folder and run the program. Each row is marked yes or no, with any profile details the person has made public.

It uses Telegram's official API and not screen clicks, so it is faster and does not break when the app's design changes. Each number is added as a temporary contact, checked and removed straight away.

Limits: people who hide themselves from phone number search show as not found. Telegram limits how many checks an account can make, so the program waits as long as Telegram asks and then carries on.`,

  'apps-dashboard': `Why it exists: the company has many apps and bots, and staff kept asking for the links. This page lists them all, with no account needed to look.

Admins add or edit an app directly on the page. When a link is saved, the dashboard downloads that site's icon and keeps its own copy. Apps without a public link show who to contact for access.

Built with only Go's standard library and htmx. Pages, styles, fonts and icons are packed into one program file, so there is nothing else to install. Data is kept in a single file.

Security: repeated wrong passwords lock that sign-in for 15 minutes. Links that could run scripts are refused, and changes sent from other websites are blocked. 21 automated tests cover this.`,

  'qr-profiles': `The QR code holds only the page's permanent address, so links, names and the logo can change at any time without printing it again. An automated test makes sure an edit never changes the code.

The page shows large buttons for social media, phone, WhatsApp, email and maps. It also has a save-contact button and works without JavaScript.

Privacy: it counts page views and clicks but stores no IP addresses, cookies or visitor identifiers.

Safety: only normal web, email and phone links are accepted, and uploaded logos are checked to be real images.`,

  'employee-qr-cards': `How it works: each employee has a card page with a permanent random address, and the printed QR code points to it. Name, department, photo or status can change later and the badge keeps working.

When someone leaves, an admin deactivates the card. Scanning it then shows "card inactive" and no personal details.

Admins can download one QR code, download all of them as a ZIP, or print a sheet of badges. The first staff list was imported from Excel, with a script that cleans common mistakes such as stray spaces. Importing twice does not create duplicates.`,

  'document-hub': `Why it exists: large brochures and product videos are awkward to send by email. Here a file is uploaded once and shared as a link.

Company profiles get a private link. Products get their own links and also appear together in one catalogue page. Visitors can view PDFs, images and videos in the browser, or download them, without an account.

Built as a small Go program with no outside libraries. Videos can be skipped forward without downloading the whole file. Uploads up to 500 MB are supported, and only the admin can add or delete files.`,

  'url-shortener': `Staff sign in, paste a long link and get a short company-branded one. The admin page shows how many times each link has been clicked. It is a single Go program with a small SQLite database, so it is easy to move and back up.`,
}
