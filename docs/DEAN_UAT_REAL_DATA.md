# Project Pulse: the Dean's UAT on real data

For the person running the session (the facilitator) and the Dean. About 60 minutes. This uses **real accounts and real e-mails**, not the demo teams, so what is done here stays in the system.

## Part 1. Set up (the facilitator, one day before)

1. **Both parts are green and up to date.** Laravel Cloud shows green; Vercel is on the latest push.
2. **Laravel Cloud Scheduler is ON** (reminders, automatic failure of an unapproved Monitoring Form row, automatic archiving).
3. **Keep money on the Laravel Cloud card.** The free month ends about 2026-12-19; after that it is 5 USD a month.
4. **Replace the Gmail App Password** that was shown in an earlier screenshot, then check mail: log in as the Dean, **Administration > Email Check**, press **Check the connection**, send a test e-mail to your own address and to one other address. If it does not arrive, read the **last e-mails** list: Accepted means the mail server took it, Failed shows the reason.
5. **Backup if e-mail fails:** in the Laravel Cloud Commands console run `php artisan pulse:password-link person@example.com` (add `--welcome` for a brand-new account). It prints a one-time link (60 minutes) for that person to choose their own password. Give it only to the person it is for.
6. **Start clean.** If demo or test accounts are still in the system and only the Dean should stay: `php artisan pulse:clear-accounts --keep=<dean e-mail>` (dry run first; add `--really` to do it; it cannot be undone).
7. **Tell the real people first.** Every account created sends an invitation e-mail and every notice is e-mailed. Say who will get mail and from which address (the Gmail sender). Free Gmail sends only a few hundred e-mails a day, so **do not import the whole student list on the first day: import 5 to 10 students first.**
8. **Ask the Dean these before the session** (the system has a guess for each, shown in brackets):
   - the score needed to pass a defense, and the Final Defense pass mark (not decided);
   - the school's required thesis margins, paper size and page numbering (1.5 inch left, 1 inch other sides, Letter);
   - how many weeks after finishing a group is archived by itself (4);
   - whether an adviser may also act as the Grammarian for a group she advises (nothing stops it).

## Part 2. The Dean's tasks (in this order)

Mark each: **OK** worked and was clear, **~** worked but was confusing, **X** did not work. Say out loud what you expect before you press a button. Press **Feedback** (top right) for anything broken, confusing or good.

| # | Task | Result | Notes |
|---|---|---|---|
| 1 | Log in. Open **Home**: is it clear what needs you? | | |
| 2 | Open your **Profile**: upload your signature picture and check your name and e-mail. | | |
| 3 | **Administration > Email Check**: what does it tell you? Send a test e-mail to yourself. | | |
| 4 | **Administration > Users > Add user**: create one real adviser with a real address. Did the e-mail arrive? Did the person manage to choose a password from the link? | | |
| 5 | On that person press **Email link** (a new password link) and tick **Also acts as** (Panelist or Grammarian). Check the person sees two profiles at the top right and can switch. | | |
| 6 | **Import the student list** with 5 to 10 real students. Read the preview before confirming. Did each student get an invitation? | | |
| 7 | Ask a student to register or log in with the link. Do they land on "Pending Group Assignment"? | | |
| 8 | The adviser opens **Assigned Groups** and creates a group with those students. Does the student see the invitation and can accept? Does the Dean see the group under **Projects**? | | |
| 9 | **Requirements**: create one assignment of your own (a file, with instructions and a due date). Does the student get a notice that opens the exact assignment? | | |
| 10 | **Requirements > Forms**: upload one form for every student and check a student can open it. | | |
| 11 | **Messages**: send a message to the adviser and to a student. | | |
| 12 | **Defenses**: open the board. Schedule the **Proposal Defense** is the adviser's job: watch it from your side. Try to schedule an **Alpha** for a group that has not passed Proposal (it should be refused with a clear reason). | | |
| 13 | **Groups at Risk** on Home, then **Reports**: open the **Group Directory** and the **Program Status Summary**, check the preview, press **Print / Save as PDF** and look at the paper copy (header, filters, page numbers, report number). | | |
| 14 | **Administration > Audit Logs**: find what you did today. | | |
| 15 | **Feedback**: read what testers sent and mark one Resolved. | | |
| 16 | Press **Feedback > Rate the system** and answer the ten statements. | | |

**Stages that need a real group to get there** (do these later, as groups reach them, or run them in a separate demo session): the Capstone Monitoring Form signature for Alpha, Beta and Omega; the Final Defense and its rubric; manuscripts and the similarity report; the consultation form chain; sending a manuscript to the Grammarian and the certificate; archiving. Their task lists are in `docs/UAT_CHECKLISTS.md` (Dean 3 to 12 and Together A to F).

## Part 3. After the session (the facilitator)

1. On the Dean's **Feedback** page press **Export CSV** twice (the messages and the usability scores). They are lost if the data is later cleared.
2. Put the results into `docs/Project_Pulse_UAT_Plan.xlsx` (new rows; never wipe the old results).
3. Write down every place where the Dean hesitated or read a sentence twice, even when it "worked": that is a design problem.
4. Decide what to fix, tell the Dean the answers to the questions in step 8, and plan the next round.
