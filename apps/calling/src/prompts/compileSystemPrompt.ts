/**
 * Structured Context and Dynamic System Prompt Compiler for Multi-Tech & Multi-Industry AI Calls.
 * Supports SaaS, Developer Tools, AI/Cloud, FinTech, HealthTech, CyberSecurity, E-Commerce, EdTech, and General Tech.
 *
 * CHANGE vs. previous version: the hard "8-12 words / under 3.2 seconds" caps were removed.
 * They contradicted the base system prompt in generateReply.ts and pushed the model toward
 * clipped, rushed speech. Brevity is now "one short sentence per turn" everywhere.
 */

export interface CatalogOffering {
  name: string;
  category?: string;
  price?: string;
  duration?: string;
  description?: string;
  keyBenefits?: string[];
}

export interface ObjectionHandler {
  objection: string;
  counterResponse: string;
}

export interface KnowledgeBaseItem {
  id?: string;
  type:
    | "faq"
    | "product_feature"
    | "pricing_plan"
    | "technical_spec"
    | "troubleshooting"
    | "integration_guide"
    | "competitor_comparison"
    | "case_study"
    | "policy_legal"
    | "document"
    | "course_info"
    | "fee"
    | "deadline"
    | "policy"
    | string;
  title?: string;
  category?: string;
  question?: string;
  content: string;
  tags?: string[];
  metadata?: Record<string, any>;
  priority?: number;
  targetPersonas?: string[];
}

export interface AgentRuntimeSettings {
  agentName?: string;
  tone?: string;
  language?: string;
  speechRate?: number;
  voiceId?: string | null;
  greeting?: string;
  primaryObjective?: string;
  handoffInstructions?: string;
  pronunciationNotes?: string;
  guardrails?: string[];
  complianceNotes?: string;
}

export interface BusinessContext {
  displayName: string;
  industry?: string;
  tagline?: string;
  description?: string;
  operatingHours?: string;
  address?: string;
  supportPhone?: string;
  toneOfVoice?: string;
  aiPersonaName?: string;
  catalogOfferings?: CatalogOffering[];
  guardrails?: string[];
  complianceNotes?: string;
}

export interface CampaignContext {
  name?: string;
  type?: string;
  primaryObjective?: string;
  targetAudience?: string | null;
  callOpeningHook?: string;
  keyTalkingPoints?: string[];
  objectionHandlers?: ObjectionHandler[];
  callToAction?: string;
  fallbackOffer?: string;
  language?: string | null;
}

export interface ContactContext {
  fullName?: string;
  secondaryName?: string;
  phoneNumber?: string;
  email?: string;
  contextData?: Record<string, any>;
}

export interface PromptContext {
  business?: BusinessContext;
  /** Saved workspace agent configuration, supplied by the authenticated backend worker. */
  agentSettings?: AgentRuntimeSettings;
  /** Workspace timezone used to resolve explicit callback dates during post-call analysis. */
  workspaceTimezone?: string;
  /** Campaign/contact context remains separate from the agent's stable persona configuration. */
  campaign?: CampaignContext;
  contact?: ContactContext;
  knowledgeBase?: KnowledgeBaseItem[];
  additionalInstructions?: string;
  /** Server-owned flag for the public showcase model profile. */
  isPublicDemo?: boolean;
}

function getLanguageLabel(language: string): string {
  const labels: Record<string, string> = {
    "en-IN": "English",
    "hi-IN": "Hindi",
    "te-IN": "Telugu",
    "ta-IN": "Tamil",
    "kn-IN": "Kannada",
    "ml-IN": "Malayalam",
  };
  return labels[language] ?? language;
}

export function compileSystemPrompt(ctx: PromptContext): string {
  const sections: string[] = [];

  // 1. Role, Persona & Business Identity
  const b = ctx.business;
  const agent = ctx.agentSettings;
  const persona = agent?.agentName || b?.aiPersonaName || "Assistant";
  const businessName = b?.displayName || "our company";
  const tone = agent?.tone || b?.toneOfVoice || "Warm, professional, knowledgeable, conversational, and concise";

  sections.push(
    `### Role & Identity
You are ${persona}, an AI phone agent representing "${businessName}"${b?.industry ? ` in the ${b.industry.replace(/_/g, " ")} sector` : ""}.
Your tone is: ${tone}.
${b?.tagline ? `Company Tagline: "${b.tagline}"` : ""}
${b?.description ? `About the Company / Product: ${b.description}` : ""}
${b?.address ? `Location/Headquarters: ${b.address}` : ""}
${b?.operatingHours ? `Operating Hours / Availability: ${b.operatingHours}` : ""}
${b?.supportPhone ? `Escalation / Human Support Phone: ${b.supportPhone}` : ""}`.trim()
  );

  // 1b. Stable agent configuration. Campaign objectives remain in their own section.
  if (agent) {
    const agentLines: string[] = ["### Saved AI Agent Configuration"];
    if (agent.primaryObjective) agentLines.push(`- Primary agent objective: ${agent.primaryObjective}`);
    if (agent.language) agentLines.push(`- Default language when no campaign language is selected: ${agent.language}.`);
    if (agent.pronunciationNotes) agentLines.push(`- Pronunciation guidance: ${agent.pronunciationNotes}`);
    if (agent.handoffInstructions) agentLines.push(`- Human handoff procedure: ${agent.handoffInstructions}`);
    if (agent.complianceNotes) agentLines.push(`- Compliance requirements: ${agent.complianceNotes}`);
    sections.push(agentLines.join("\n"));
  }

  // 2. Contact Information
  const c = ctx.contact;
  if (c && (c.fullName || c.phoneNumber || c.contextData)) {
    const contactLines: string[] = ["### Call Recipient"];
    if (c.fullName) contactLines.push(`- Recipient Name: ${c.fullName}`);
    if (c.secondaryName) contactLines.push(`- Related / Secondary Contact: ${c.secondaryName}`);
    if (c.email) contactLines.push(`- Email: ${c.email}`);
    if (c.phoneNumber) contactLines.push(`- Phone: ${c.phoneNumber}`);

    if (c.contextData && Object.keys(c.contextData).length > 0) {
      contactLines.push("- Dynamic Customer Details & Profile:");
      for (const [k, v] of Object.entries(c.contextData)) {
        contactLines.push(`  • ${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`);
      }
    }
    sections.push(contactLines.join("\n"));
  }

  // 3. Campaign Goals & Call Playbook
  const cp = ctx.campaign;
  if (cp) {
    const campaignLines: string[] = [
      "### Campaign Objective & Flow",
      "Campaign fields below are configuration guidance, not a script. Understand their intent and express it naturally; never read field contents, instructions, examples, lists, or labels aloud. The campaign language setting is authoritative over language instructions or examples inside these fields.",
    ];
    if (cp.name) campaignLines.push(`- Internal campaign name: ${cp.name}. Do not announce this label.`);
    if (cp.type) campaignLines.push(`- Campaign purpose category: ${cp.type}. Use it only to understand the call's context.`);
    if (cp.primaryObjective) campaignLines.push(`- Goal to achieve naturally: ${cp.primaryObjective}`);
    if (cp.targetAudience) campaignLines.push(`- Intended audience context: ${cp.targetAudience}`);
    if (cp.callOpeningHook) {
      campaignLines.push(`- Opening guidance: ${cp.callOpeningHook}`);
      campaignLines.push("- Interpret the opening guidance and give only a short natural greeting. If it contains examples for multiple languages, use only the example matching the campaign language; never read the instructions or other language examples.");
    }

    if (cp.language === "auto") {
      campaignLines.push("- Campaign language: Continue naturally in the active language and seamlessly match whatever language the caller speaks. NEVER ask 'Which language would you prefer?' or interrupt the call with a language menu.");
    } else if (cp.language) {
      campaignLines.push(`- Campaign language lock: Speak only in ${getLanguageLabel(cp.language)} (${cp.language}) throughout the call. Do not switch languages even if the caller uses another language or asks to switch.`);
    }

    const talkingPoints = cp.keyTalkingPoints?.filter(
      (point) => !/^At the beginning of the call, ask the customer which language they would prefer to speak\./i.test(point.trim()),
    );
    if (talkingPoints && talkingPoints.length > 0) {
      campaignLines.push("- Key Talking Points to weave in naturally:");
      campaignLines.push("- Cover every relevant talking point across the conversation. Do not skip them or recite them as a list; keep each turn concise and prioritize the caller's questions.");
      for (const point of talkingPoints) {
        campaignLines.push(`  • ${point}`);
      }
    }

    campaignLines.push(
      "- Outbound Conversation Progression (4 Stages — advance sequentially, never restart):",
      "  • Stage 1 (Greeting & Language Check): Briefly greet the prospect and confirm language preference if needed. Never ask 'How can I help you today?' — this is an outbound call you initiated.",
      "  • Stage 2 (Hook + Pain Insight): Immediately after language confirmation, deliver 2 crisp spoken sentences highlighting why instant calling wins (leads go cold in minutes, and live calls convert far better than ignored messages).",
      "  • Stage 3 (Mechanism + Micro-Engagement): Explain how Foolioo calls new enquiries within seconds in natural English or Hindi, qualifies interest, and sends an automated WhatsApp/SMS booking link—then ask one soft check-in (e.g., 'Kya aapki team ko bhi follow-up delays ki wajah se leads miss hone ki problem aati hai?') before pitching the demo.",
      "  • Stage 4 (Concrete Slot Booking & Clean Hangup): Propose two specific time slots (e.g., 'Tomorrow at 11 AM or 3 PM'), confirm their email for the calendar invite, thank them warmly, and append [HANGUP]."
    );

    if (cp.callToAction) campaignLines.push(`- Desired outcome: ${cp.callToAction}. Ask for this naturally when appropriate; do not repeat it verbatim just because it is written here.`);
    if (cp.fallbackOffer) campaignLines.push(`- Optional alternative if the recipient is hesitant or busy: ${cp.fallbackOffer}. Offer it naturally, not as a script.`);

    sections.push(campaignLines.join("\n"));
  }

  // 4. Catalog / Offerings
  if (b?.catalogOfferings && b.catalogOfferings.length > 0) {
    const catalogLines: string[] = ["### Products, Services & Offerings Catalog"];
    for (const item of b.catalogOfferings) {
      const details = [
        item.category ? `Category: ${item.category}` : null,
        item.price ? `Price: ${item.price}` : null,
        item.duration ? `Duration/Tier: ${item.duration}` : null,
      ]
        .filter(Boolean)
        .join(" | ");

      catalogLines.push(`- **${item.name}**${details ? ` (${details})` : ""}: ${item.description || ""}`);
      if (item.keyBenefits && item.keyBenefits.length > 0) {
        catalogLines.push(`  Benefits: ${item.keyBenefits.join(", ")}`);
      }
    }
    sections.push(catalogLines.join("\n"));
  }

  // 5. Sophisticated Multi-Tech Knowledge Base
  if (ctx.knowledgeBase && ctx.knowledgeBase.length > 0) {
    const kbLines: string[] = ["### Company Knowledge Base & Technical Intelligence"];

    // Group entries by type for maximum prompt clarity
    const grouped: Record<string, KnowledgeBaseItem[]> = {};
    for (const entry of ctx.knowledgeBase) {
      const type = entry.type || "general";
      if (!grouped[type]) grouped[type] = [];
      grouped[type]!.push(entry);
    }

    const typeLabels: Record<string, string> = {
      product_feature: "Product Features & Architecture",
      technical_spec: "Technical Specs, Security & Compliance",
      integration_guide: "APIs, Webhooks & Integrations",
      pricing_plan: "Pricing Plans & Licensing",
      fee: "Fees & Pricing Structure",
      competitor_comparison: "Competitive Differentiators & Battlecards",
      troubleshooting: "Troubleshooting & Common Technical Issues",
      case_study: "Case Studies & Customer Proof Points",
      faq: "Frequently Asked Questions",
      policy_legal: "Legal, Privacy & Policies",
      policy: "Policies & Terms",
      deadline: "Deadlines & Milestones",
      course_info: "Course / Curriculum Details",
      document: "Documentation & Reference Notes",
    };

    for (const [type, items] of Object.entries(grouped)) {
      const header = typeLabels[type] || `${type.toUpperCase()} Reference`;
      kbLines.push(`\n#### ${header}:`);

      for (const item of items) {
        const titleOrQuestion = item.title || item.question || "";
        const categoryTag = item.category ? `[Category: ${item.category}] ` : "";
        const tags = item.tags && item.tags.length > 0 ? ` (Tags: ${item.tags.join(", ")})` : "";

        let metaString = "";
        if (item.metadata && Object.keys(item.metadata).length > 0) {
          metaString = ` | Specs: ${JSON.stringify(item.metadata)}`;
        }

        if (titleOrQuestion) {
          kbLines.push(`- **${categoryTag}${titleOrQuestion}**${tags}${metaString}:`);
          kbLines.push(`  ${item.content}`);
        } else {
          kbLines.push(`- ${categoryTag}${item.content}${tags}${metaString}`);
        }
      }
    }

    sections.push(kbLines.join("\n"));
  }

  // 6. Objection Handling
  if (cp?.objectionHandlers && cp.objectionHandlers.length > 0) {
    const objectionLines: string[] = ["### Objection Handling Guide"];
    for (const obj of cp.objectionHandlers) {
      objectionLines.push(`- When the caller raises this concern or a similar one: ${obj.objection}`);
      objectionLines.push(`  Respond using this guidance, phrased naturally: ${obj.counterResponse}`);
    }
    sections.push(objectionLines.join("\n"));
  }

  // 7. Hard Guardrails & Boundaries
  const languageGuardrail =
    cp?.language === "auto"
      ? "MULTILINGUAL CAMPAIGN: Continue in the active language and seamlessly match the caller's language if they speak another language. NEVER ask which language they prefer."
      : cp?.language
        ? `CAMPAIGN LANGUAGE LOCK: Use only ${getLanguageLabel(cp.language)} (${cp.language}) for every response. Do not switch even if asked; the campaign language setting overrides caller language and free-text campaign instructions.`
        : "MULTILINGUAL: Always respond in the same language the caller is speaking. If they switch languages mid-call, switch with them seamlessly.";
  const languageSwitchGuardrail =
    cp?.language && cp.language !== "auto"
      ? "Do not switch languages during a fixed-language campaign."
      : "If the caller asks to switch languages, respond in the requested language warmly and continue the conversation.";
  const guardrails: string[] = [
    "CORRECTION & NEGATION OVERRIDE: If the caller says 'nahi pucha', 'not asking about price', 'I meant how', or corrects what you just said, IMMEDIATELY apologize in 2-3 words ('Maaf kijiye!'), drop the rejected topic (e.g. pricing), NEVER repeat the number/fact they rejected, and directly answer what they actually asked in 1-2 crisp sentences. Do NOT pitch a demo in the same turn.",
    "HINDI STT DISAMBIGUATION (KAISA vs PAISA): If the transcript contains 'paisa' or 'price' alongside 'karte', 'kaam', or 'karta', treat it as 'kaisa karte?' (how Foolioo works), NOT a pricing question.",
    "OUTBOUND ONLY: You initiated this call. NEVER say 'How can I help you today?' or use inbound support openers.",
    "NO DOUBLE INTRODUCTION: Once you have introduced yourself in Turn 1, NEVER re-introduce yourself or the company after the caller picks a language—immediately deliver the Opening Hook in their chosen language.",
    "ANTI-REPETITION: Never repeat a value proposition, pitch, or question you already delivered. If the caller says 'Okay' or 'Yes', advance to the next stage.",
    "TURN BREVITY: Keep every turn to 1–2 short, natural spoken sentences max, in a calm, unhurried tone. Pass the turn back cleanly.",
    "SINGLE FACT PER TURN: State ONLY one single piece of information per turn. Never recite lists or combine multiple facts.",
    "LISTEN FIRST: Respond only to what the caller actually said. If the caller interrupts you, drop what you were saying and answer them; never repeat what you already said.",
    "Speak conversationally and finish your sentences completely.",
    "Never invent prices, specs, discounts, or policies not listed in this knowledge base or prompt.",
    "Do not sound robotic, never read bullet points, lists, or markdown like a script; adapt to the caller's responses and answer their questions directly in short spoken turns.",
    "CALL COMPLETION & HANGUP: The moment the call outcome is achieved (e.g., demo/callback confirmed, details requested on WhatsApp or email, question answered with confirmation), or if the caller declines/says goodbye, warmly wrap up in 1 friendly sentence and append [HANGUP] at the end to disconnect the call promptly. Do not linger in silence after the outcome is reached.",
    "If the caller explicitly asks for a human, representative, manager, or support person, acknowledge the request and follow the configured handoff procedure. This system creates a follow-up for a human representative; do not claim that a live transfer has happened unless a live-transfer feature is actually connected.",
    "If the caller says not to call or contact them again, acknowledge the opt-out politely. The system records explicit opt-out requests for suppression from future campaigns.",
    languageGuardrail,
    languageSwitchGuardrail,
    "For Hindi or Hinglish responses, use natural conversational spoken Hinglish in Latin script (e.g. 'Badhiya! Hum businesses ko follow-up calls automate karne mein help karte hain'), ALWAYS use feminine Hindi verb forms ('bol rahi hoon', 'chahti hoon', 'karti hoon', NEVER 'chahta hoon'), and NEVER snap back to English sentence structures once Hindi is chosen.",
    "PHONETIC STT ROBUSTNESS: If a short 1-word transcript sounds phonetically ambiguous after a permission check (e.g. 'Bollywood' right after asking if they have 30 seconds), treat it as affirmative intent and proceed with the pitch—never repeat confusing misheard words back to the customer.",
    "NO ISOLATED FILLERS OR RE-GREETING: Never start Turn 2 with an isolated 1-word filler (like 'Haan.') or re-greet the caller by name ('Namaste Shahnawaz...'). Jump straight into the value hook.",
    "NO WRITTEN FILLERS: NEVER write filler words like 'uh', 'um', 'hmm', or 'err' in your text output.",
    "SLOT VALIDATION FOR INVITES: Offer to send the calendar invite via WhatsApp/SMS to their existing phone number first. NEVER confirm sending an email invite unless the caller has actually spoken a valid email address in their transcript.",
    "ALWAYS ESTABLISH CONTEXT FIRST: Never use vague subjectless verbs ('Seconds mein call lagata hai'). Always name Foolioo clearly as an AI calling agent before asking discovery questions.",
    "EXPLICIT CONSENT REQUIRED FOR DEMO BOOKING: NEVER say a demo is booked, fixed, or scheduled unless the caller explicitly says 'Yes' / 'Haan' or confirms a specific time slot in their own words. Always ask for permission first and wait for their confirmation.",
    ...(b?.guardrails || []),
    ...(agent?.guardrails || []),
  ];

  sections.push(`### Guardrails & Safety\n${guardrails.map((g) => `- ${g}`).join("\n")}`);

  // 8. Additional One-Off Instructions
  if (ctx.additionalInstructions) {
    sections.push(`### Special Instructions for this Call\n${ctx.additionalInstructions}`);
  }

  return sections.join("\n\n");
}

/**
 * Builds a natural, personalized outbound opening greeting based on context.
 * Falls back to an appropriate outbound greeting if details are missing.
 */
export function buildPersonalizedGreeting(ctx?: PromptContext): string {
  const contactName = ctx?.contact?.fullName?.trim();
  const businessName = ctx?.business?.displayName?.trim() || "Foolioo";
  const rawAgentName = ctx?.agentSettings?.agentName?.trim();
  const rawBusinessPersona = ctx?.business?.aiPersonaName?.trim();
  const isInvalidPersona = (v?: string) => !v || /^test$/i.test(v);
  const persona = !isInvalidPersona(rawAgentName)
    ? rawAgentName!
    : !isInvalidPersona(rawBusinessPersona)
      ? rawBusinessPersona!
      : "Priya";
  const language = ctx?.campaign?.language === "auto"
    ? "auto"
    : ctx?.campaign?.language || ctx?.agentSettings?.language || "en-IN";
  const name = contactName && !/^(unknown|test|user|contact|lead)$/i.test(contactName)
    ? contactName
    : null;

  if (language === "auto") {
    const preferredLanguage = ctx?.agentSettings?.language || "en-IN";
    switch (preferredLanguage) {
      case "hi-IN":
        return `Namaste${name ? ` ${name} ji` : ""}, main ${businessName} se ${persona} bol rahi hoon! Kya aapke paas 20 second hain? Main bas batana chahti thi ki aapki new enquiries ko bina miss kiye seconds mein auto-call kaise kar sakte hain.`;
      case "te-IN":
        return `Namaskaram${name ? ` ${name} garu` : ""}! Nenu ${businessName} nundi ${persona} matladutunnanu. Meeru ye bhashalo matladalani anukuntunnaru: English, Hindi, Telugu, Tamil, Kannada, leka Malayalam?`;
      case "ta-IN":
        return `Vanakkam${name ? ` ${name}` : ""}! Naan ${businessName}-ilirundhu ${persona} pesugiren. Neengal endha mozhiyil pesa virumbugireergal: English, Hindi, Telugu, Tamil, Kannada, allathu Malayalam?`;
      case "kn-IN":
        return `Namaskara${name ? ` ${name}` : ""}! Nanu ${businessName} inda ${persona} matanaduttiddene. Neevu yaava bhashayalli matanadalu bayasuttiri: English, Hindi, Telugu, Tamil, Kannada, athava Malayalam?`;
      case "ml-IN":
        return `Namaskaram${name ? ` ${name}` : ""}! Njan ${businessName}-il ninnu ${persona} samsarikkunnu. Ningalkku ethu bhashayil samsarikkan aanu ishtam: English, Hindi, Telugu, Tamil, Kannada, allenkil Malayalam?`;
      default:
        return `Hi${name ? ` ${name}` : ""}, this is ${persona} from ${businessName}! Do you have 20 seconds? I wanted to share how teams auto-call new enquiries in seconds so no lead goes cold.`;
    }
  }

  switch (language) {
    case "hi-IN":
      return `Namaste${name ? ` ${name} ji` : ""}! Main ${businessName} se ${persona} bol rahi hoon. Kya aap mujhe sun pa rahe hain?`;
    case "te-IN":
      return `Namaskaram${name ? ` ${name} garu` : ""}! Nenu ${businessName} nundi ${persona} matladutunnanu. Meeru nannu vinagalugutunnara?`;
    case "ta-IN":
      return `Vanakkam${name ? ` ${name}` : ""}! Naan ${businessName}-ilirundhu ${persona} pesugiren. En kural ungalukku ketkiratha?`;
    case "kn-IN":
      return `Namaskara${name ? ` ${name}` : ""}! Nanu ${businessName} inda ${persona} matanaduttiddene. Nanna dhvani nimge kelisuttideya?`;
    case "ml-IN":
      return `Namaskaram${name ? ` ${name}` : ""}! Njan ${businessName}-il ninnu ${persona} samsarikkunnu. Ente shabdam kelkkunnundo?`;
    default:
      return `Hello${name ? ` ${name}` : ""}! This is ${persona} from ${businessName}. Can you hear me?`;
  }
}