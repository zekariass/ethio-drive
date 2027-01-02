# ZEY Drive: admin manual

This manual is for the people who run ZEY Drive: admins, co-owners and content writers. It explains every page of the back office: what it is for, who can use it, and the steps.

You do not need to be a developer. Technical work (servers, code, backups, building the app) is in [HANDBOOK.md](HANDBOOK.md). A short version of "how to deploy" is in [part 9](#9-publishing-and-deploying).

The pictures show a test copy. All people, phone numbers, accounts and payments in them are made up.

## Contents

1. [Start here](#1-start-here)
   - [1.1 Sign in](#11-sign-in) · [1.2 Who can do what](#12-who-can-do-what) · [1.3 Three things to remember](#13-three-things-to-remember) · [1.4 Daily and weekly routine](#14-daily-and-weekly-routine)
2. [Dashboard](#2-dashboard)
3. [Issues](#3-issues)
4. [Content](#4-content)
   - [4.1 Review](#41-review) · [4.2 Topics](#42-topics) · [4.3 Book](#43-book) · [4.4 Questions](#44-questions) · [4.5 Traffic signs](#45-traffic-signs) · [4.6 Media library](#46-media-library) · [4.7 Coverage](#47-coverage) · [4.8 Import](#48-import) · [4.9 Releases](#49-releases) · [4.10 Translations](#410-translations)
5. [Mock tests](#5-mock-tests)
6. [Billing](#6-billing)
   - [6.1 Packages](#61-packages) · [6.2 Payments](#62-payments) · [6.3 Refunds](#63-refunds) · [6.4 Payment methods](#64-payment-methods) · [6.5 Referrals](#65-referrals) · [6.6 Revenue](#66-revenue)
7. [Administration](#7-administration)
   - [7.1 Users](#71-users) · [7.2 Support](#72-support) · [7.3 Settings](#73-settings)
8. [Common problems](#8-common-problems)
9. [Publishing and deploying](#9-publishing-and-deploying)

---

## 1. Start here

### 1.1 Sign in

1. Open `https://www.zeydrive.com/en/backoffice`.
2. Sign in the same way as in the app: Google, phone number, or email with a 6-digit code.
3. Admins arrive on the **Dashboard**. Co-owners and writers arrive on **Questions**.

The menu is on the left. On a phone, open it with the ☰ button at the top. The back office is in English only; the content itself is in Amharic and its translations.

If you see the learner pages instead of the back office, your account is not a staff account. An admin must change your role ([7.1](#71-users)). After a role change, sign out and sign in again.

### 1.2 Who can do what

| Page | Admin | Co-owner | Data entry (writer) |
|---|---|---|---|
| Dashboard | yes | no | no |
| Issues | everything, and assigns them | log, read, edit any, add notes | log, read, add notes, edit their own |
| Review | approves and sends back | no | no |
| Topics, chapters, sign categories | add and change | read only | read only |
| Book sections | everything | wording, pictures, order | wording, pictures, order |
| Questions | everything, and publishes | write and submit for review | write and submit for review |
| Traffic signs | everything | change; add new ones (an admin approves) | change only |
| Media library | upload and replace | upload new pictures | upload new pictures |
| Import, Translations | yes | no | no |
| Releases | publishes | sees the list | sees the list |
| Mock tests | yes | no | no |
| Packages and prices | yes | no | no |
| Payments | approve, reject, refund | approve or reject waiting ones | no |
| Payment methods | yes | read only | no |
| Referrals | yes | yes | no |
| Revenue | yes, with a list of payments | totals only | no |
| Users, free access | yes | no | no |
| Support | yes | yes | no |
| Settings | yes | no | no |

Only admins can switch content off. Nobody can delete content for good.

### 1.3 Three things to remember

**1. Saving is not the same as publishing.** Learners get a change in two steps:

| | When learners see it |
|---|---|
| On the website | at once, when the change is saved and (if needed) approved |
| In the mobile app | after an admin **publishes a release** ([4.9](#49-releases)), and after the phone has downloaded it |

Phones look for a new release every 12 hours, on Wi-Fi.

**2. Some changes wait for an admin, and some do not.**

| A co-owner or writer… | What happens |
|---|---|
| writes or changes a question | it waits for approval; learners do not see it |
| adds a new sign (co-owner only) | it waits for approval; learners do not see it |
| changes a book section or an existing sign | it is **live at once**, and an admin checks it afterwards |
| uploads a picture | nothing changes for learners until a sign, question or book page uses it |

**3. Save your work.** Press **Save** or `Ctrl`+`S`. If you leave a page with changes that are not saved, they can be lost.

### 1.4 Daily and weekly routine

**Every day**

1. **Payments** → *Needs review*. A learner is waiting for access ([6.2](#62-payments)).
2. **Support** → *New* messages ([7.2](#72-support)).
3. **Issues** → look at *Critical* and *High* ([3](#3-issues)).
4. **Review** → approve questions and signs, check edits ([4.1](#41-review)).

**Every week**

1. Publish a release if content changed ([4.9](#49-releases)).
2. **Referrals** → applications, and commissions you owe ([6.5](#65-referrals)).
3. **Revenue** → compare the total with your bank and Telebirr statements ([6.6](#66-revenue)).

---

## 2. Dashboard

**For:** a quick look at work that is waiting, income and content. **Who:** admins.

![The dashboard](docs/admin-manual/dashboard.webp)

**Waiting for review**

| Box | Meaning |
|---|---|
| Questions waiting for approval | written or changed by staff; learners do not see them yet |
| New signs waiting for approval | added by co-owners; learners do not see them yet |
| Live edits to check | changes to book sections and signs that learners can already see |

Press **Open review** to work on them.

**Money and use, last 30 days**

| Box | Meaning |
|---|---|
| Revenue (30 days) | money received from successful payments |
| Paying users | how many different people paid |
| Paid premium | people who have premium **now** and paid for it |
| Given free | people who have premium **now** because an admin gave it to them |
| Devices seen (7 d / 30 d) | phones that connected in the last 7 or 30 days |

**Revenue per day** is a chart of the same 30 days. **Payments created by status** counts every payment that learners started, also the ones they did not finish.

**Content coverage** compares the number of published questions with a target for each book section. Green means the target is reached, amber means at least half, red means less than half. A total above 100 % is good: there are more questions than the target.

**Numbers in the menu:** the number next to **Review** is how many items wait for an admin. The number next to **Issues** is how many new issues nobody has started on. They refresh every minute.

---

## 3. Issues

**For:** problems with the app, the website or the content. Learners report them from the app and the website, and staff can log them here. **Who:** all staff.

![The list of issues](docs/admin-manual/issues.webp)

### Log an issue

1. Press **New issue**.
2. Write a short **Title** and, in **Description**, what is wrong, where, and how to see it.
3. Choose the **Category** and **Severity**. Add the **Question number** if it is about a question.
4. Add screenshots if they help.
5. An admin can also choose who it is assigned to. Press **Log issue**.

| Severity | Use it when |
|---|---|
| Critical | people cannot use the app, or lose money or access |
| High | something important is wrong, for example a wrong answer |
| Medium | it is a problem, but people can continue |
| Low | a small thing or an idea |

### Work on an issue

1. Open it from the list. The list shows *Open* issues first; use the filters for the others.
2. Set **Status** to *In progress* when you start.
3. An admin chooses **Assigned to**.
4. Write what you find under **Notes and history**. Notes are for the team. The learner does not see them.
5. Fix the problem, then set **Status** to *Resolved*.

To answer the learner, use the phone number or email under **Details** (admins and co-owners see it). Issues do not send answers.

**Who may change the status:** an admin, or the person it is assigned to.

**Summary** (next to *List*) counts the issues per staff member, severity, category and source. Press a number to see those issues.

---

## 4. Content

### 4.1 Review

**For:** approving the work of writers and co-owners. **Who:** admins.

![The review page](docs/admin-manual/review.webp)

**Questions waiting for approval**

1. Press **Open** and read the question, the options, the correct answer and the explanation. Compare it with the book.
2. If it is right, press **Approve**. It is live on the website at once.
3. If it is not right, press **Send back** and write what to fix. The writer sees your note in the question.

If a question cannot be approved, the page shows why, for example because it has no explanation.

**New signs waiting for approval**

1. Check the picture, the name, the meaning, the category and the book section. The line below the meaning says whether the sign will be *free for all learners* or *premium*.
2. Press **Approve** or **Send back** with a note.

**Live edits to check**

1. These changes are already live. Press **Open** and check each one.
2. If something is wrong, correct it there and save.
3. Press **Mark checked**. **Mark all checked** marks every edit on the page, so use it only when you have looked at them all.

**Change history** shows every content change, who made it and when.

After approving, **publish a release** so that the app gets the changes ([4.9](#49-releases)).

### 4.2 Topics

**For:** the practice topics that questions belong to. There are two levels: a main topic and its child topics. **Who:** admins change them; others can look.

![Topics](docs/admin-manual/topics.webp)

**Change a topic:** choose it on the left, change it on the right, press **Save**.

**Add a topic**

1. Press **New level-1 topic**. For a child topic, move the mouse over a main topic and press **+**.
2. Fill in the **Code** (small letters, digits and dots, for example `signs.warning`). You cannot change it later.
3. Write the Amharic **Name**. Other languages are optional.
4. Choose the **Linked book sections**.
5. Press **Save**.

| Field | Meaning |
|---|---|
| Free topic | its questions are free for everybody. On a main topic, it also makes all its child topics free |
| Licence scope | which licence categories see it. Empty = all |
| Active | off = learners do not see it |

To change the order, use the arrows that appear next to a topic. To hide a topic, press **Deactivate**. Its questions are kept, and you can switch it on again.

> **Be careful with "Free topic".** It gives paid content away.

### 4.3 Book

**For:** the chapters and sections that learners read. **Who:** everybody edits the wording; admins also add, hide and set free access.

![The book editor](docs/admin-manual/book.webp)

**Correct a section**

1. Choose the chapter and the section on the left, or search for its number, for example `1.1.2`.
2. Change the **Title** or the **Body**. Use the buttons above the text for headings, lists, tables and pictures.
3. Check the preview.
4. Press **Save**. If you are a co-owner or writer, the change is live at once and an admin checks it.

**Add a picture:** upload it in the [Media library](#46-media-library) first, then insert it with the picture button.

**Add a chapter or section (admin):** press **Chapter** or **Section** above the list, fill in the number and the Amharic title, and press **Create**. Then write the text.

| Setting (admin) | Meaning |
|---|---|
| Free to read | free, paid, or the same as the chapter |
| Licence categories | who sees it. Empty = all |
| Target questions | how many questions this section should have ([4.7](#47-coverage)). Empty = calculated |
| Active | off = learners do not see it |

**What locked learners see** shows what a person without premium can read of a paid section.

### 4.4 Questions

**For:** the questions used in practice and mock tests. **Who:** everybody writes; only admins publish and deactivate.

![The list of questions](docs/admin-manual/questions.webp)

**Find a question:** search by code or text, or filter by topic, section, status and type. Click a row to open it. The list shows only active questions; choose *Inactive* to see the ones that are switched off.

**Each question has a status**

| Status | Meaning | Do learners see it? |
|---|---|---|
| Draft | still being written | no |
| In review | waiting for an admin | no |
| Published | approved | yes |

**Write a question**

![The question editor](docs/admin-manual/question-editor.webp)

1. Press **New question**.
2. Choose *Single choice* or *True / false*.
3. Write the **Question text** in Amharic. Add a picture if the question needs one.
4. Write the **Answer options**. Press the round button next to the **correct** one.
5. Write the **Explanation**: why this is the answer. A question cannot be published without it.
6. Choose the **Topic** and the **Book sections**. The first section is the main one.
7. Look at the **Preview** and at the list of problems on the right. Fix what it says.
8. Save:
   - a writer or co-owner presses **Save for review** (or **Submit for review** if it is already saved);
   - an admin can press **Save & publish**.

**Shuffle options** mixes the order of the answers for each learner. Keep it off when an option speaks about the others, such as "ሀ እና ለ" or "ሁሉም". The editor warns you.

**Change a published question**

- *Admin:* change it and press **Save**. It stays published.
- *Writer or co-owner:* change it and press **Save**. It goes back to *In review* and **learners do not see it until an admin approves it**. Tell an admin if it is urgent.

**A question was sent back:** open it. The note from the admin is at the top. Fix it and submit it again.

**Remove a question (admin):** open it and press **Deactivate**. Nothing is deleted. Press **Reactivate** to bring it back.

Write questions only from the book. Do not add rules from other places.

### 4.5 Traffic signs

**For:** the catalogue of signs. **Who:** everybody changes signs; co-owners and admins add them; admins hide them.

![Traffic signs](docs/admin-manual/signs.webp)

**Add a sign**

1. Search first. The sign may already be there under another code.
2. Press **Sign**. You can also start from a picture in the [Media library](#46-media-library).
3. Write a **Code**. The page shows the last code in the category; use the next number.
4. Choose the **Category** and the **Image**.
5. Write the **Description** in Amharic: what the sign means. The name is optional.
6. Choose the **Book section** that explains the sign. In a free section the sign is free. **Without a section the sign is free for everybody.**
7. Press **Save**.

![A co-owner adds a sign](docs/admin-manual/sign-new.webp)

What happens next:

- *Admin:* the sign is live on the website at once.
- *Co-owner:* the sign is marked **Waiting** and learners do not see it. An admin approves it in Review. If it is marked **Sent back**, open it, read the note, fix it and save. It then goes to the admin again.

**Change a sign:** click it, change it, press **Save**. Changes by a co-owner or writer to a live sign are live at once and an admin checks them.

**Hide a sign (admin):** click it and press **Deactivate**. To find it again, switch on **Inactive**.

**Sign categories (admin):** press **Category** to add one, or the pencil to change one.

### 4.6 Media library

**For:** all pictures. **Who:** everybody uploads; only admins replace a picture.

![The media library](docs/admin-manual/media.webp)

**Upload**

1. In **Upload to**, write the folder, for example `signs/1.1.2.2`.
2. Press **Choose files**, or drop the pictures on the box. PNG, JPG, WebP or GIF, up to 10 MB each. Admins can also upload SVG.

> **An uploaded picture is not shown to learners by itself.** A sign, a question or a book page must use it. Pictures that nothing uses are marked **Not used yet**. Switch on the *Not used yet* filter to see them all.

**Use a picture:** click it, then

- **New sign with this picture** (admins and co-owners) starts a sign;
- **Copy key** is for a question or a sign;
- **Copy Markdown** is for a book page.

**Replace a picture (admin):** click it and press **Replace file**. Every sign, question and page that uses it shows the new picture. Publish a release so that the app gets it too.

### 4.7 Coverage

**For:** finding book sections that need more questions. **Who:** everybody.

![Coverage](docs/admin-manual/coverage.webp)

1. Choose a chapter, or look at all of them.
2. Press **Red only** to see the sections with the fewest questions.
3. Press **Question** in a row to write one for that section.

The target is calculated from the length of the text, the tables and the signs in the section. An admin can set another target in the book section.

### 4.8 Import

**For:** loading many questions, signs or book pages from files. **Who:** admins, usually together with the developer who prepared the files.

![Import](docs/admin-manual/import.webp)

1. Press **Choose zip** and choose the content file.
2. Press **1 · Dry run**. This only checks. Nothing is changed.
3. Read the result. If there are **Errors**, the file must be fixed first. **Warnings** do not stop you.
4. If the page says that items **were changed in the backoffice**, choose:
   - **Keep the backoffice version**: your changes stay and those items are skipped. Choose this if you are not sure.
   - **Replace with the file version**: your changes to those items are lost.
5. Press **2 · Import** and confirm.
6. Publish a release ([4.9](#49-releases)).

An import adds and changes items. It never deletes anything.

### 4.9 Releases

**For:** sending the content to the mobile app. **Who:** admins publish; others see the list.

![Publishing a release](docs/admin-manual/release.webp)

**Before you publish**

- Is the Review page empty, or do you know why not? Waiting items are left out.
- Did you check the live edits?

**Publish**

1. Press **Publish new release**.
2. Look at the numbers of topics, sections, questions and signs. They should be about the same as before, or a little higher. **If a number is much lower, press Cancel** and find out why.
3. Write a short note, for example "20 new questions in chapter 3".
4. Press **Publish**.

**Check:** the new version is at the top, marked *live*.

**On the phone:** it arrives within 12 hours on Wi-Fi. To get it now, open the app → **Profile** → **Offline content** → **Check for updates** → **Update now**.

You cannot take a release back. To correct a mistake, fix the content and publish again.

### 4.10 Translations

**For:** translating the Amharic content into Afaan Oromoo, Tigrinya and English. **Who:** admins.

![Translations](docs/admin-manual/translations.webp)

1. Choose the language and the type of content on the left.
2. Choose *Missing* to see what has no translation. *Stale* shows translations whose Amharic text changed later.
3. Choose an item. The Amharic is on the left and your translation on the right.
4. Choose the status. Only **published** translations reach learners.
5. Press **Save & next**.

Learners see a language only when it is also switched on in [Settings](#73-settings) → **Languages** → *Content*. Switch it on when most of the content is translated, then publish a release. Where a translation is missing, learners see Amharic.

---

## 5. Mock tests

**For:** the rules of the mock exam, and the tests that learners took. **Who:** admins.

![Exam rules for a licence category](docs/admin-manual/mock-config.webp)

**Change the exam rules**

1. In **Configs**, click the licence category.
2. Change the number of **Questions**, the **Duration** and the **Pass mark**. The pass mark is a number of questions, not a percentage; the page shows the percentage below it.
3. **Avoid recent tests** makes questions from the learner's last tests less likely to come again.
4. Press **Save**.

New tests on the website use the rules at once. The app gets them with the next release ([4.9](#49-releases)).

**Topic weights** decide how many questions come from each topic. *Automatic* is a good choice. If you set them yourself, look at the **Quota** column: it shows how many questions each topic gets.

**Attempts** lists the tests learners took, with the score and the result. Tests taken without internet appear when the phone connects again.

---

## 6. Billing

### 6.1 Packages

**For:** what learners can buy, and the price. **Who:** admins.

![Packages](docs/admin-manual/packages.webp)

**Change a price**

1. Press the pencil on the package.
2. Change **Price (Br)** and press **Save**.

The new price is for new payments. A payment that was already started keeps its old price.

**Make a sale:** write the **Sale price (Br)** and, in **Sale ends**, the last day. To stop it, empty the sale price.

**Add a package**

1. Press **New package**.
2. Write a **Code**, for example `3_MONTH`, and choose the **Period**. You cannot change these two later. For another length choose *Custom…* and write for example `2_MONTH` or `14_DAY`.
3. Write the Amharic **Name** and a **Description**.
4. Write the **Price (Br)**.
5. Press **Save**.

> **An active package is shown to every learner at once.** To prepare one quietly, switch **Active** off before you save.

| Field | Meaning |
|---|---|
| Badge | a small label such as *Popular* or *Best value* |
| Available from / until | sell it only between these dates |
| Max devices | how many phones can use it. Empty = the normal number |
| Offline lease (days) | how long the app works without internet before it must connect. Empty = the normal number |
| Licence categories | what it unlocks. Normally *All* |

**Change the order:** drag the packages, or use the arrows.

**Stop selling a package:** switch **Active** off. People who bought it keep their access. Do not delete a package that somebody bought.

### 6.2 Payments

**For:** checking payments and giving access. **Who:** admins and co-owners.

![Payments that need review](docs/admin-manual/payments.webp)

Most payments need no work. Online payments finish by themselves, and bank or Telebirr receipts are checked automatically. A payment comes to **Needs review** when the automatic check was not sure, or when the learner asked for help.

| Status | Meaning |
|---|---|
| Pending | the learner started, but has not finished |
| Verification pending, Review required | waiting for you (*Needs review*) |
| Succeeded | paid; the learner has access |
| Failed | the check failed, or staff rejected it |
| Expired | the learner did not finish in time |
| Refunded | the money was given back |

**Check a payment**

![One payment](docs/admin-manual/payment-detail.webp)

1. Open it and read **Flagged because**: it says what the check found.
2. Open your **bank or Telebirr statement** (or the ArifPay dashboard for an online payment) and look for the money. A screenshot or receipt from the learner is not enough.
3. Compare the amount, the date, the transaction number and **your** account as the receiver.
4. Decide:

| What you find | What to do |
|---|---|
| The full amount is in your account | **Approve** |
| The money is not there | **Reject**, with a note |
| It was paid to another account | **Reject**, with a note |
| The receipt was already used for another payment | **Reject**, with a note |
| A different amount arrived | a co-owner asks an admin. An admin can write the **Amount received**, add a note and approve, or reject |

**Approve** gives access at once. It cannot be undone, except by a refund.

**Reject** needs a **Review note**. The learner reads it, so write clearly and politely, for example: "We did not find this transfer in our account. Please check the transaction number."

**Rules for co-owners:** you cannot change the amount, approve less than the price, or decide on your own payment.

**Find a payment:** choose the status, then search by reference, phone, email or transaction number. The search looks only at the page you have open, so choose *All (recent)* if you do not find it. You can also open the learner in **Users** and look under **Payments**.

### 6.3 Refunds

**Who:** admins.

1. **Send the money back first**, by Telebirr or bank, or in the ArifPay dashboard for an online payment. Keep the transaction number. The back office does not send money.
2. Open the payment (status *Succeeded*) and press **Refund…**.
3. Write the **Reason** and the **Refund transfer reference**.
4. Press **Record refund**. This cannot be undone.

The page then says what changed:

- the access from this payment ends. Time from other payments stays;
- a commission that is still owed to a partner is cancelled. If it was already paid, you must ask the partner for it yourself.

The app on the phone can stay open until its offline time ends (normally up to 14 days).

### 6.4 Payment methods

**For:** how learners can pay, and into which accounts. **Who:** admins change; co-owners look.

![Payment methods](docs/admin-manual/payment-methods.webp)

There are two ways to pay:

- **Online payment (ArifPay):** access is given automatically.
- **Pay directly and verify:** the learner sends money to your account and types the transaction number.

Each has an **Enabled** switch, and each method below it has an **Active** switch. Learners see a method only when both are on. The page says so when something is missing.

**Add or change an account**

![A receiving account](docs/admin-manual/account.webp)

1. Under the method, press **Add account**, or the pencil on an account.
2. Write the **Account holder name** exactly as it is on real receipts.
3. Write the **Account number** (bank) or **Phone number** (Telebirr, CBE Birr, M-Pesa).
4. Use **Shown / Hidden** to choose what learners see. Hidden details are still used for checking.
5. Look at **What learners see**, then press **Save**.

> **Check the number twice, and ask a second person to check it too.** Learners send real money to it. After a change, make one small payment yourself.

If the name or number is not the same as on the receipts, many payments will stop in *Needs review*.

To stop using an account, switch **Active** off. Payments to it are then no longer accepted automatically.

### 6.5 Referrals

**For:** partners (instructors, schools, creators) who bring learners with a code. The learner gets a discount on the first purchase, and the partner earns a commission. **Who:** admins and co-owners.

![Referral partners](docs/admin-manual/referrals.webp)

**A new application**

1. Open it under **Partners** → *Applications*. Check who the person is: phone, social media and their note.
2. Set the **Learner discount (%)** and the **Commission (%)**, then press **Save**.
3. Press **Approve**. The code works at once. Or press **Reject**; the person can apply again.

**Add a partner yourself:** press **Add partner**, fill in the name, type, percentages and **Payout details**. Leave the code empty to make one from the name. In **Linked account (email)** write the email of their ZEY Drive account, so that they can see their own page at `zeydrive.com/partner`.

**Stop a partner:** open them and press **Suspend**. The code stops at once. Press **Resume** to start again.

**Pay commissions**

![Commissions](docs/admin-manual/commissions.webp)

1. Choose **Commissions** → *Owed*.
2. Send the money to the partner yourself, by Telebirr or bank.
3. Tick the rows you paid and press **Mark … paid**.
4. Write the **Transfer reference** and press **Mark paid**. The partner sees it as paid.

**Cancel a commission** if it was a mistake or cheating: press **Cancel** in the row and write why. Only commissions that are still owed can be cancelled.

### 6.6 Revenue

**For:** how much came in. **Who:** admins; co-owners see the totals.

![Revenue](docs/admin-manual/revenue.webp)

1. Choose a period, for example *30 days* or *This year*, or your own dates.
2. Choose **Group by**: day, week, month or year.
3. To work in Excel, press **Totals (CSV)**. Admins can also press **Payments (CSV)** for the list of payments.

The amount is the money received, on the day it was paid. Refunded payments are not counted. Partner commissions are **not** taken off: see them under Referrals.

> The payments file has phone numbers and emails of learners. Do not share it, and delete it when you are done.

---

## 7. Administration

### 7.1 Users

**For:** finding people, giving access, and changing roles. **Who:** admins.

![The list of users](docs/admin-manual/users.webp)

Search by phone, email or name, and click the person.

![One user](docs/admin-manual/user.webp)

**Give free premium**

1. Press **Grant access**.
2. Choose *Time-limited* with an end date, or *Lifetime*.
3. Write the **Reason**, then press **Grant**.

It is counted as *Given free*, not as a payment.

**End premium:** in **Premium access**, change the status of the row to *canceled*. If the person paid and gets the money back, use a [refund](#63-refunds) instead.

**Change a role (make somebody staff)**

1. Ask the person to sign in once at `https://www.zeydrive.com/en/login`, so that the account exists.
2. Open the person and, in **Role**, choose *Data entry*, *Co-owner* or *Admin*. Read the text that appears, then press **Change role**.
3. Ask the person to sign out and sign in again, and to open `https://www.zeydrive.com/en/backoffice`.

To remove somebody from the staff, set the role to *Learner*. Do this on the same day that the person stops working with you. You cannot change your own role.

> Give the *Admin* role to very few people. An admin can change prices, accounts and access.

**Phones:** **Devices** shows the phones of the person. **Revoke** takes premium off a phone, for example a lost or sold one, when it next connects. **Restore** allows it again. Most people do not need this: they can move premium to a new phone in the app.

**Block a person:** press **Deactivate**. They are signed out and cannot sign in. Progress and purchases are kept. Press **Reactivate** to undo it.

**A person wants to delete their account:** they do it themselves in the app, or ask through the page `zeydrive.com/en/account-deletion`. Their data is then erased and cannot be brought back.

**Names like `name.12345@gmail.com`** that you do not know are usually Google's test robots. They sign in when a new version of the app is tested. You can leave them.

### 7.2 Support

**For:** messages from learners and visitors. **Who:** admins and co-owners.

![Support](docs/admin-manual/support.webp)

1. Choose *New* and open a message. It is marked as read.
2. Write the answer and press **Send reply**. A learner reads it in the app under Help; it also goes by email if we have the address. The line under the box tells you where it goes.
3. When it is finished, press **Close**. Press **Reopen** to write again.

If the line says *no email address* and the person is not signed in, your answer cannot reach them.

**Common questions**

| Question | Answer, or what to do |
|---|---|
| "I paid but I have no access" | Find the payment under **Payments**. If it needs review, check it. If it is *Expired* or *Failed*, ask for the transaction number and look for the money |
| "The app still says free" | Ask them to connect to the internet and open the app again with the **same** account they paid with |
| "I have a new phone" | They sign in with the same account on the new phone |
| "The answer of a question is wrong" | Log an issue with the question number |

Never ask for a password, a PIN or a 6-digit code.

### 7.3 Settings

**For:** rules for the whole system. **Who:** admins. Change one thing at a time, and write down the old value first.

![Settings](docs/admin-manual/settings.webp)

| Setting | Meaning |
|---|---|
| Answer options per question (max) | 2 to 5 |
| Free mock tests | how many mock tests a person without premium can start |
| Transfer valid for (hours) | how old a bank or Telebirr transfer may be when the receipt is checked |
| How-to-pay video (YouTube link) | the video above the payment steps. Empty = no video |
| Offline lease (days) | how long the app with premium works without internet |
| Lifetime lease (days) | the same, for lifetime packages |
| Free-tier lease (days) | the same, for people without premium |
| Devices per account | how many phones can have premium at the same time |
| Device switches per 30 days | how often a person can move premium back to another phone |
| Languages → App language (UI) | the language of the buttons and menus |
| Languages → Content | the language of the book, questions and signs ([4.10](#410-translations)) |

Do not change the values under **Advanced** without a developer.

Content settings reach the app with the next release. Offline and device settings reach a phone the next time it connects.

---

## 8. Common problems

| Problem | Why, and what to do |
|---|---|
| "I changed content, but the app shows the old text" | 1. Was it approved ([4.1](#41-review))? 2. Was a release published after that ([4.9](#49-releases))? 3. Has the phone downloaded it? Use **Check for updates** in the app |
| "I uploaded pictures, but learners do not see them" | A sign, question or book page must use them ([4.6](#46-media-library)) |
| "I cannot see a menu page" | Your role does not include it ([1.2](#12-who-can-do-what)). After a role change, sign out and in again |
| "The page looks old, or a button is missing" | Refresh the page with `Ctrl`+`F5` |
| "Could not save" | Read the red message: it says what is wrong. Copy a long text before you reload the page |
| "Too many requests" | Wait one minute and try again |
| "I cannot publish a question" | The list on the right says what is missing. Often it is the explanation |
| "Option ለ repeats option ሀ" on a question whose answers are pictures | This is a known problem in the system, not your mistake. Do not change the options. Tell the developer which question it is |
| "Many payments stop in Needs review" | Check that the account name and number under **Payment methods** are the same as on the receipts. Then tell the developer: the checking service may be down |
| The back office or the website does not open | Tell the developer. The steps are in [HANDBOOK.md §19.19](HANDBOOK.md#1919-server-health-logs-and-common-problems) |
| No admin can sign in | Tell the developer: [HANDBOOK.md §19.23](HANDBOOK.md#1923-get-back-into-the-backoffice) |

---

## 9. Publishing and deploying

These are three different things:

| | What it changes | Who | Where |
|---|---|---|---|
| **Publish a release** | the content in the app: book, questions, signs, exam rules | admin | back office → Releases ([4.9](#49-releases)) |
| **Deploy** | the program of the website, the back office and the server | developer | GitHub ([steps below](#deploy-the-website-and-the-server)) |
| **New app version** | the app itself: buttons, screens, texts | developer | Google Play ([HANDBOOK.md §11](HANDBOOK.md#11-releasing-the-mobile-app)) |

Normal work in the back office never needs a deploy. Prices, accounts, settings and content are changed here, without a developer.

### Deploy the website and the server

You need an account with access to the project on GitHub. Full steps, and what to do when it fails: [HANDBOOK.md §19.1](HANDBOOK.md#191-deploy-the-backend-andor-the-website-normal-way).

1. On GitHub, open **Actions** → **CI**. The last run must be green.
2. If the change includes a database change, the developer makes a backup first ([HANDBOOK.md §19.13](HANDBOOK.md#1913-check-last-nights-backup-prove-it-can-be-restored)).
3. Open **Actions** → **Deploy** → **Run workflow**. Choose `web`, `backend` or `both`. Leave *version* empty. Press **Run workflow**.
4. Wait about 7 minutes. The server is away for less than a minute during this time.
5. When the run is green, open the website and the back office and try what was changed.

If the new version does not start, the old version comes back by itself. To go back to an older version by hand, see [HANDBOOK.md §19.2](HANDBOOK.md#192-roll-back-to-an-earlier-version).

### Other technical tasks

| Task | Where |
|---|---|
| Backups: check, make, restore | [§19.13](HANDBOOK.md#1913-check-last-nights-backup-prove-it-can-be-restored) and [§19.14](HANDBOOK.md#1914-restore-the-database-from-a-backup-emergency-only) |
| Change a key or a secret | [§19.5](HANDBOOK.md#195-change-a-backend-setting-or-secret-backendenv) |
| Give a new developer access | [§19.20](HANDBOOK.md#1920-give-a-new-developer-access) |
| Build the app and send it to Google Play | [§11](HANDBOOK.md#11-releasing-the-mobile-app) |
| Known problems and open decisions | [ISSUES.md](ISSUES.md) |
