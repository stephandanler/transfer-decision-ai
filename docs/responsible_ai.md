# Responsible AI: EU AI Act and GDPR check

Status: 19 December 2026.

Not legal advice; a student assessment from the primary texts and the Commission's draft guidance.

## 1. Would the tool be a high-risk AI system?
- Annex III, point 4(a) lists "AI systems intended to be used for the recruitment or selection of natural persons,
  in particular ... to analyse and filter job applications, and to evaluate candidates". Footballers are employees;
  the workflow ranks and shortlists named players for signing. The Commission's AI Act Service Desk places
  "automated job matching and ranking" tools and candidate sourcing tools that generate shortlists in point 4(a).
- Article 6(3) lets an Annex III system escape the high-risk label if it does not materially influence decisions
  (narrow procedural task, improving a completed human activity, pattern detection, preparatory task). The
  exception does not apply where the system profiles natural persons: such a system "shall always be considered
  to be high-risk". The workflow scores players' performance (FM26 composite), health (injury availability) and
  likely behaviour (willingness signals): that is profiling. The human approval step does not change the
  classification; commentary on the Commission's draft guidelines (19 May 2026) notes tools can be high-risk where
  they materially influence employment decisions even if a human decides.
- Conclusion: if a club put this workflow into service in the EU, it would very likely be high-risk under
  Article 6(2) and Annex III 4(a), with no Article 6(3) way out.

## 2. Does it apply to this project?
- Article 2(8): the Regulation does not apply to research, testing or development of AI systems before they are
  placed on the market or put into service (real-world testing excepted). This is a backtest on past data, not
  used for any real decision, so no AI Act obligations apply to it as built.
- Timing for a real deployment: the Digital Omnibus on AI (Regulation (EU) 2026/1744, in force 27 July 2026)
  moved the Annex III high-risk obligations from 2 August 2026 to 2 December 2027.

## 3. GDPR
- Injury histories are data concerning health (Art. 4(15), Art. 9 GDPR): processing is prohibited unless an
  Art. 9(2) condition applies. "Manifestly made public by the data subject" (9(2)(e)) covers only what the player
  published himself, not media or Transfermarkt compilations. A club would need a documented Art. 9 basis (in
  practice explicit consent at the medical, or a narrowly argued exception) before using third-party injury data.
- Art. 22: no decision is based solely on automated processing; a person approves signals and the shortlist.
- Players have started objecting to the processing of their performance and injury data by data firms
  (Project Red Card, Art. 21 UK GDPR), a reputational and legal risk for any club tool.

## 4. What the workflow already does about it (safeguards built in)
- Human approval of AI-read signals (Stage A) and of the shortlist (Stage B); approval bound to exact parameters.
- Every AI "yes" needs an evidence id; uncited facts are flagged; the judge may move off rank 1 only within 5%
  (enforced in code); all runs are logged.
- Coach preferences are not an input; citizenship is used only for the LaLiga limit on non-EU registrations; ratings are
  labelled as proxies.
- Gaps for a real deployment: data-protection impact assessment, Art. 9 basis for injury data, bias testing of
  ratings (star bias, league bias), registration and conformity steps for a high-risk system.

## Sources
- AI Act Annex III (AI Act Service Desk): https://ai-act-service-desk.ec.europa.eu/en/ai-act/annex-3
- AI Act Service Desk, employment examples: https://ai-act-service-desk.ec.europa.eu/en/employment-0
- AI Act Article 6: https://artificialintelligenceact.eu/article/6/
- AI Act Article 2: https://artificialintelligenceact.eu/article/2/
- Digital Omnibus dates (Regulation (EU) 2026/1744): https://iagovernance.com/en/blog/ai-act-2026-timeline/ ;
  https://www.regulation-ai.eu/en/omnibus/
- Commission draft guidelines on high-risk classification (19 May 2026):
  https://digital-strategy.ec.europa.eu/en/library/draft-commission-guidelines-classification-high-risk-ai-systems ;
  DLA Piper summary: https://knowledge.dlapiper.com/dlapiperknowledge/globalemploymentlatestdevelopments/2026/eu-commission-publishes-draft-guidelines-on-high-risk-ai-in-employment
- GDPR and player health data: https://www.irwinmitchell.com/news-and-insights/expert-comment/post/102hi9n/data-protection-in-sport-tackling-gdpr-issues ;
  https://www.lewissilkin.com/insights/2018/04/26/we-store-medical-and-biometric-data-of-our-athletes-what-will-gdpr-and-the-uk-data-protection
- Project Red Card: https://www.computerweekly.com/news/366622859/Footballers-object-to-processing-of-performance-data
