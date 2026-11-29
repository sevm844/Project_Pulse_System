// The Final Defense rubric of the College of Information and Communications Technology: two papers, "Oral Presentation" and
// "Final Documentation". Every criterion is rated 1, 2 or 3 and counts its weight times rating / 3; each paper is out of 100 and the
// defense score is the average of the two. (The server keeps the keys and weights in App\Support\FinalRubric.)

export type FinalCriterion = {
  key: string;
  label: string;
  weight: number;
  // What a rating of 1, 2 and 3 means, as printed on the paper form (one paragraph per entry).
  levels: [string[], string[], string[]];
};

export type FinalPaper = { id: "oral" | "documentation"; title: string; criteria: FinalCriterion[] };

export const FINAL_PAPERS: FinalPaper[] = [
  {
    id: "oral",
    title: "Oral Presentation",
    criteria: [
      {
        key: "oral_language",
        label: "Language Use and Delivery",
        weight: 25,
        levels: [
          [
            "Uses inappropriate and/or simplistic vocabulary, makes consistent errors in grammar",
            "Engages in numerous and distracting verbal pauses, and does not make effective use of eye contact or body language",
            "Fails to speak clearly and audibly and/or delivers material in a flat or lifeless way",
            "Dresses inappropriately",
          ],
          [
            "Selects words appropriate for an audience and uses correct grammar",
            "Engages the audience with appropriate verbal cues and eye contact",
            "Speaks clearly and confidently, limits the uses of vocalized pauses, and varies tone and pitch appropriately",
            "Projects a sense of individuality and personality dresses appropriately",
          ],
          [
            "Uses rich, varied, and appropriate vocabulary",
            "Captivates the audience with effective verbal cues and body language, while maintaining excellent eye contact",
            "Speaks clearly, effectively and confidently, avoids all unnecessary pauses and varies tone and pitch appropriately",
            "Projects a sense of individuality and an engaging personality dresses appropriately",
          ],
        ],
      },
      {
        key: "oral_content",
        label: "Content",
        weight: 25,
        levels: [
          ["Does not clearly define the topic or present the main idea or logically organize the information", "Does not successfully answer the core question"],
          [
            "Clearly defines the topic and organizes the information logically and appropriately for its purpose",
            "Answers core question effectively and with an understanding of its relevancy, clearly linking evidence to thesis",
          ],
          ["Clearly defines the topic and its significance", "Specifically addresses the core question and proposes viable solutions to the problem with detailed supporting evidence"],
        ],
      },
      {
        key: "oral_organization",
        label: "Organization and Preparation",
        weight: 25,
        levels: [
          [
            "Exhibits lack of planning and organization which results in a confusing overall presentation.",
            "Presents in a choppy, hesitant manner lacking transitions.",
            "Simplistically explains key points without appropriate and relevant supporting evidence,",
            "Does not make effective use of notes or memory aides",
            "Ends the presentation without conclusions based on evidence",
          ],
          [
            "Presents logical transitions between main topics and ideas",
            "Emphasizes key points",
            "Uses notes or other memory aides effectively to structure presentation if necessary",
            "Adjusts style of presentation to purpose and audience",
            "Coherently ends presentation with conclusions based on evidence",
          ],
          [
            "Presents ideas and information with logical sequencing and seamless transitions",
            "Develops and connects key points throughout and emphasizes them with rich, varied, and relevant supporting materials",
            "Executes a flowing presentation, using notes or other memory aides if necessary",
            "Ends the presentation with a logical, effective, and relevant conclusion",
          ],
        ],
      },
      {
        key: "oral_questions",
        label: "Responds to Questions",
        weight: 25,
        levels: [
          [
            "Is unable to reference the appropriate content and performance standards",
            "Is unable to answer the questions with accurate supporting evidence",
            "Is tentative or unclear in responses",
          ],
          ["Is able to reference the appropriate content and applied learning standards", "Responds to all questions accurately, thoughtfully and truthfully"],
          [
            "Connects the appropriate content and performance standards to all aspects of the presentation",
            "Answers questions coherently and completely, addressing clearly each part to the question",
            "Confidently answers with information that demonstrates extensive knowledge of the subject and accurately references outside sources",
          ],
        ],
      },
    ],
  },
  {
    id: "documentation",
    title: "Final Documentation",
    criteria: [
      {
        key: "doc_intro",
        label: "Definition of Project / Introduction",
        weight: 5,
        levels: [
          ["Introduction does not clearly explain the nature and structure of the capstone, its rationale and relevance to discipline."],
          ["Introduction clearly presents the capstone, its nature, relevance and structure."],
          ["Introduction makes strong case for the value the capstone provides to the discipline, as well as presenting its nature and structure."],
        ],
      },
      {
        key: "doc_rationale",
        label: "Thesis / Capstone Rationale",
        weight: 5,
        levels: [
          ["Rationale is unclear, inconsistent, inappropriate, or not suitably original."],
          ["Rationales appropriate, clearly presented, consistently applied, and suitably original."],
          ["Rationales clear, consistent, sophisticated, and strikingly original."],
        ],
      },
      {
        key: "doc_literature",
        label: "Familiarity with / Grounded in Literature. Knowledgeable of the current state of the discipline",
        weight: 10,
        levels: [
          ["Does not indicate familiarity with literature; has large gaps and shows little grounding of the capstone in the literature. No substantive engagement."],
          ["Displays familiarity with reasonably full range of literature; demonstrates an appropriate grounding and engagement with the literature."],
          ["Displays impressive familiarity with full range of and grounding in literature; engages with it substantively and productively."],
        ],
      },
      {
        key: "doc_method",
        label: "Methodology or Plans for the Project",
        weight: 5,
        levels: [
          ["Methodology is not clearly presented, not appropriately or adequately applied to capstone."],
          ["Methodology is clearly presented, relevant and appropriately applied to capstone."],
          ["Methodology and project are mutually enriching."],
        ],
      },
      {
        key: "doc_results",
        label: "Results / Findings / Demonstration of Thesis Argument and Claims",
        weight: 10,
        levels: [
          [
            "Outcomes minimally address research questions and fail to demonstrate its claims persuasively.",
            "Presentation minimally addresses research questions; structure reflects a lack of organization, detail, understanding and/or accuracy.",
          ],
          [
            "Outcomes address research questions.",
            "Presentation of evidence uses argumentation and is reasonably persuasive in making connections with research ideas.",
          ],
          [
            "Outcomes thoroughly address research questions.",
            "Presentation of evidence conveys a mastery of argumentation.",
            "Structure provides a coherent and clear focus of new understandings.",
          ],
        ],
      },
      {
        key: "doc_summary",
        label: "Summary / Conclusion or closing argument",
        weight: 10,
        levels: [
          [
            "Capstone / thesis summary is minimally supported by results and/or findings; exhibits a lack of original ideas, personal interpretation of findings, and/or an inability to draw an inventive synopsis.",
          ],
          ["Summary sufficiently supported by results and/or findings while adequately and accurately summarizing the capstone."],
          ["Summary presents carefully analyzed information to present inventive and originally developed decisions and/or conclusions supported by results and/or findings."],
        ],
      },
      {
        key: "doc_references",
        label: "Bibliography / References",
        weight: 5,
        levels: [
          ["Lack of proper format and limited details with many sources missing or incomplete."],
          ["Bibliography / References are mostly complete and correctly formatted. Capstone contains a variety of sources."],
          ["Bibliography / References are complete (all sources shown) and correctly formatted; inserted to validate evidence."],
        ],
      },
      {
        key: "doc_writing",
        label: "Writing",
        weight: 10,
        levels: [
          ["Writing is unclear, distracts from meaning, is not at appropriate level, or contains excessive errors."],
          ["Writing is clear and appropriately sophisticated, with virtually no errors, and supports meaning."],
          ["Writing is at or near professional level, has no errors, and enhances meaning."],
        ],
      },
      {
        key: "doc_technical",
        label: "Technical Quality",
        weight: 10,
        levels: [
          ["Limited used of appropriate technology (ie animation and graphics). Audio (voice input/output) is used fairly."],
          ["Technology was used appropriately."],
          ["Technology is used to the full extent."],
        ],
      },
      {
        key: "doc_output",
        label: "Output",
        weight: 30,
        levels: [["The output does not meet the objectives of the study"], ["The output meets some of the objectives of the study"], ["The output meets all the objectives of the study"]],
      },
    ],
  },
];

export const FINAL_KEYS = FINAL_PAPERS.flatMap((paper) => paper.criteria.map((criterion) => criterion.key));

// A paper as a percentage (0 to 100); unrated criteria count nothing.
export const finalPaperScore = (paper: FinalPaper, ratings: Record<string, number>) =>
  Math.round(paper.criteria.reduce((sum, criterion) => sum + (criterion.weight * (ratings[criterion.key] ?? 0)) / 3, 0) * 100) / 100;

// The defense score: the average of the two papers.
export const finalTotal = (ratings: Record<string, number>) =>
  Math.round(((finalPaperScore(FINAL_PAPERS[0], ratings) + finalPaperScore(FINAL_PAPERS[1], ratings)) / 2) * 100) / 100;

export const finalComplete = (ratings: Record<string, number>) => FINAL_KEYS.every((key) => ratings[key] >= 1 && ratings[key] <= 3);

export const finalTitle = (course: string) => `${course} Capstone Project Final Defense Rubric`;
