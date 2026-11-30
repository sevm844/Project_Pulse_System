# Project Pulse: the technical choices, in plain words

For the Dean and the school's reviewers. One page. It says what the system is made of, why, what it costs, and what still has to be confirmed.

## What the system is made of

| Part | What we use | Where it runs |
|---|---|---|
| The website people see | Next.js (React) | Vercel |
| The brain (rules, logins, e-mails, reminders) | Laravel | Laravel Cloud |
| The database (people, groups, scores, history) | PostgreSQL | Laravel Cloud |
| Uploaded files (assignments, forms, reports) | Private storage bucket | Laravel Cloud |
| The manuscript editor | Built into the system | Inside the website and the brain |
| E-mail notices | The mail server of the sending account | Gmail's server for now |

## Why Laravel Cloud for the brain, the database and the files (and not Supabase)

1. **All the school's rules live in Laravel** (who may approve, the manuscript lock before a defense, the audit log, notices, reminders). Supabase is a database, file and login service; it does not run Laravel. We would still need a place to host Laravel, so we would pay and manage two companies for the same result.
2. **One place is simpler and faster.** The brain and the database sit side by side, so every page asks the database over a short road. One dashboard, one bill, one place to look when something is wrong.
3. **Reminders need a scheduler** (defense tomorrow, assignment due, a Monitoring Form nobody approved, automatic archiving). On Laravel Cloud it is one switch.
4. **We are not locked in.** The database is ordinary PostgreSQL and the file storage is one setting. If the school later prefers Supabase or another host, we change settings; we do not rebuild the system.
5. It was discussed and agreed with the technical adviser.

## Why our own document editor (and not Google Docs or Word)

1. **The school keeps the papers.** Manuscripts, versions and comments live in the school's own database, not in someone's Google or Microsoft account.
2. **The system can enforce the school's rules.** Editing locks the day before an Alpha, Beta or Omega defense; every submitted version is frozen and can be compared; the Dean sees who typed and when; the Dean's decision sits beside the version.
3. **No extra accounts and no per-student fees.**

Honest limits: changes from other members appear after about 1 to 2 seconds, and it has fewer layout tricks than full Word (the exported PDF keeps the proper look). A Google Docs option is prepared but switched off; it needs UB's Google administrator to allow sharing with `@ub.edu.ph` and some parts are not built (daily activity, the defense lock).

## What it costs and what keeps it running

- **Laravel Cloud:** a free month that ends about **19 December 2026**, then about 5 US dollars a month. The card must have money or the site stops.
- **Vercel:** the current plan; check its limits if many students use the system at once.
- **E-mail:** a free Gmail sender allows only a few hundred e-mails a day. Later the school should use an address on its own domain.

## How people and data are protected

- Nobody, not even the Dean, sets, sees or knows a password. A person chooses their own from a one-time link.
- Logins end after 8 hours; 30 minutes without activity signs the person out; 10 wrong passwords lock that e-mail for 15 minutes.
- Every important action goes into an audit log that only the Dean reads.
- Each role sees only what it needs; a student sees only their own group. Files are private and opened only by people allowed to see them.
- Terms and Privacy pages are in the system (drafted by us; the school should review them).

## To confirm before everyone uses it

- [ ] **Database backups:** check in Laravel Cloud that backups are on, how long they are kept, and that someone has tried a restore.
- [ ] **Who owns the accounts:** Laravel Cloud, Vercel, GitHub and the sender e-mail should belong to the school or to named people, with a second person who can get in.
- [ ] **Scheduler is ON** in Laravel Cloud.
- [ ] **Sender address** on a school-owned domain, and the Gmail App Password replaced.
- [ ] **Data privacy:** the school's data protection officer reviews the Terms and Privacy pages.
- [ ] **Known gap:** a student's UB e-mail is not yet verified at registration, so someone could register with another person's number. The adviser, who chooses who joins a group, is the only gate for now. Verifying the e-mail is the proper fix.

## Questions only the school can answer

The defense pass cut-offs and the Final Defense pass mark; the required thesis margins, paper size and page numbering; how many weeks after finishing a group is archived; whether an adviser may also act as Grammarian for a group she advises.
