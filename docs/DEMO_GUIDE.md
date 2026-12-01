# Project Pulse: the demo data, explained

Make it with `php artisan uat:seed --password="Passw0rd!x1"` (backend folder; on a production server add `--force`). Remove it with
`php artisan uat:reset`. Every account has the same password.

## The idea: six teams, one at each point of the capstone

Open a different team to see a different stage. The students are named by their team.

| Team | Students | AppDev adviser | Where the team is | What to try |
|---|---|---|---|---|
| **Team 1** Title Proposal | Ana (leader), Ben | Santos | One title waits for the adviser | Santos: approve, ask for changes or reject the title |
| **Team 2** Client Consultation | Carla (leader), Dan | Santos | Two titles approved, consultation started | Santos: confirm the one title to defend |
| **Team 3** Proposal Defense | Ella | Cruz | Defense is **today**, panel of three. Consultation form given, still empty | Panelists: score it on the Proposal rubric. Cruz: record the result. Ella: fill the consultation form |
| **Team 4** Alpha stage | Felix (leader), Gina | Cruz (Capstone: Santos, Technical: Mendoza) | Passed the Proposal Defense. The manuscript is now the Dean's to read. Consultation form waits for Santos | Dean: manuscript, comment, decision. Santos: sign the consultation form |
| **Team 5** Final stage | Jun (leader), Kim | Cruz (Capstone: Cruz, Technical: Mendoza) | All five defenses passed. Consultation form signed, waits for the Dean | Dean: note the form. Grammarian: issue the certificate. Secretary: receive the outputs, then archive |
| **Team 6** Final Defense today | Lara (leader), Miko | Cruz | Proposal, Alpha, Beta, Omega passed. **Final Defense today**, panel of three | Panelists: score on the Final rubric (two papers). Dean: record the result |
| No group yet | Hana, Ivan | (none) | Has no group | Santos or Cruz: add them to a group |

## The people

| Role | Name | Email | Does what |
|---|---|---|---|
| Dean | Dean Reyes | uat-dean@uat.test | Alpha to Final defenses and the Monitoring Form, his assignments, the manuscript, similarity reports, certificates, the consultation form (notes it as Department Chairperson), users, audit logs, feedback |
| Adviser | Adviser Santos | uat-adviser-santos@uat.test | AppDev adviser of Teams 1 and 2; **Capstone adviser** of Team 4 (signs its consultation form and Monitoring Form rows) |
| Adviser | Adviser Cruz | uat-adviser-cruz@uat.test | AppDev adviser of Teams 3 to 6; Capstone adviser of Team 5 |
| Adviser | Adviser Mendoza | uat-adviser-mendoza@uat.test | **Technical adviser** of Teams 4 and 5: reads their manuscript and Monitoring Form, comments |
| Dean's Secretary | Secretary Lopez | uat-secretary@uat.test | Gives the consultation forms, receives the final outputs, archives |
| Grammarian | Grammarian Diaz | uat-grammarian@uat.test | Checks Team 5's manuscript, issues the certificate |
| Panelists | Ramos (chair), Torres, Bautista | uat-panelist-ramos / -torres / -bautista @uat.test | Team 3's Proposal Defense and Team 6's Final Defense (both today), Team 4's Alpha Defense (not scored by a panel) |
| Students | Ana, Ben, Carla, Dan, Ella, Felix, Gina, Jun, Kim, Lara, Miko, Hana, Ivan | uat-ana, uat-ben ... uat-ivan @uat.test | See the table above |

## What each defense is scored on

- **Proposal Defense:** the panelists fill the department rubric (ten criteria, rated 1 to 4, total out of 40) and sign; the group's AppDev adviser records the result.
- **Alpha, Beta, Omega:** no panel and no score. The group's Capstone Monitoring Form is signed by the Capstone or Technical adviser (at least a day before) and then by the Dean; the Dean's signature is the only way a group passes.
- **Final Defense:** the panelists fill the two papers (Oral Presentation and Final Documentation, ratings 1 to 3, weighted); the score is the average of the two papers; the Dean records the result.

## The two lanes

- **The adviser's lane (AppDev):** her groups, her assignments, the title proposal, the Proposal Defense.
- **The Dean's lane:** his assignments (Milestone monitoring form, Final manuscript, Final poster), the manuscript, the later defenses.

## Where each person looks first

- **Adviser Santos:** *Assigned Groups*, *Requirements* (and its **Consultation** tab).
- **Adviser Cruz:** *Defense* (Team 3 today).
- **Dean Reyes:** *Defenses*, *Manuscripts* (Team 4), *Certificates*, *Requirements > Consultation*.
- **A student:** the dashboard, then Requirements (Assignments, Pending, Completed, Forms, **Consultation**), My Project, Defense.
- **Panelists:** *Defenses* (open the rubric of Team 3 and Team 6).
- **Grammarian:** *Certificates*. **Secretary:** *Forms > Consultation*, *Final Output Records*.

## The consultation form (F-ACAD-08)

The Dean's Secretary gives a group the form; the students write each consultation and send it; the group's adviser (its Capstone adviser, or its AppDev adviser until one is named) signs;
signing sends it to the Dean, who notes it. Demo states: Team 3 = given and empty, Team 4 = with Santos, Team 5 = signed by Cruz and with the Dean.
Signatures are optional (a form without a picture prints a blank line to sign by hand). The form downloads as PDF or Word and always fits one page.

## After the session

The testers' feedback and survey answers belong to their demo accounts, so `uat:reset` removes them too. **Save the results first**: on the Dean's Feedback page press
**Export CSV** next to the usability survey and next to the feedback list.
