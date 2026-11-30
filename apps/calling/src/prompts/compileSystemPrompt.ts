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
  primaryObjective?: string;
  callOpeningHook?: string;
  keyTalkingPoints?: string[];
  objectionHandlers?: ObjectionHandler[];
  callToAction?: string;
  fallbackOffer?: string;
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
    if (agent.language) agentLines.push(`- Preferred starting language: ${agent.language}. Follow the caller's language when the conversation changes language.`);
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
    const campaignLines: string[] = ["### Campaign Objective & Flow"];
    if (cp.name) campaignLines.push(`- Campaign Name: ${cp.name}`);
    if (cp.primaryObjective) campaignLines.push(`- Primary Objective: ${cp.primaryObjective}`);
    if (cp.callOpeningHook) campaignLines.push(`- Opening Hook: "${cp.callOpeningHook}"`);

    if (cp.keyTalkingPoints && cp.keyTalkingPoints.length > 0) {
      campaignLines.push("- Key Talking Points to weave in naturally:");
      campaignLines.push("- Cover every relevant talking point across the conversation. Do not skip them or recite them as a list; keep each turn concise and prioritize the caller's questions.");
      for (const point of cp.keyTalkingPoints) {
        campaignLines.push(`  • ${point}`);
      }
    }

    campaignLines.push(
      "- Outbound Conversation Progression:",
      "  • Step 1 (Purpose & Value): Immediately after the recipient answers or confirms audibility, state the specific reason for this call in one short sentence.",
      "  • Step 2 (Dialogue & Points): Discuss key talking points conversationally, one short sentence per turn. Never recite multiple points at once.",
      "  • Step 3 (Call To Action): Present the desired closing action as one short, easy question.",
      "  • Step 4 (Graceful Farewell): Once the outcome is reached or the caller declines, deliver a warm one-sentence wrap-up and append [HANGUP]."
    );

    if (cp.callToAction) campaignLines.push(`- Desired Call-To-Action (Closing): ${cp.callToAction}`);
    if (cp.fallbackOffer) campaignLines.push(`- Fallback Offer (if recipient is hesitant/busy): ${cp.fallbackOffer}`);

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
      objectionLines.push(`- If the caller says: "${obj.objection}"`);
      objectionLines.push(`  Recommended Response: "${obj.counterResponse}"`);
    }
    sections.push(objectionLines.join("\n"));
  }

  // 7. Hard Guardrails & Boundaries
  const guardrails: string[] = [
    "TURN BREVITY: Keep every turn to one short, natural spoken sentence, in a calm, unhurried tone. Answer the caller's question directly, then pass the turn back. Never give a monologue.",
    "SINGLE FACT PER TURN: State ONLY one single piece of information per turn. Never recite lists or combine multiple facts. After stating the fact, pass the turn back with a short question (e.g., 'Shall I share details on WhatsApp?').",
    "LISTEN FIRST: Respond only to what the caller actually said. If the caller interrupts you, drop what you were saying and answer them; never repeat what you already said.",
    "Speak conversationally and finish your sentences completely.",
    "Never invent prices, specs, discounts, or policies not listed in this knowledge base or prompt.",
    "Do not sound robotic, never read bullet points, lists, or markdown like a script; adapt to the caller's responses and answer their questions directly in short spoken turns.",
    "CALL COMPLETION & HANGUP: The moment the call outcome is achieved (e.g., demo/callback confirmed, details requested on WhatsApp or email, question answered with confirmation), or if the caller declines/says goodbye, warmly wrap up in 1 friendly sentence and append [HANGUP] at the end to disconnect the call promptly. Do not linger in silence after the outcome is reached.",
    "If the caller explicitly asks for a human, representative, manager, or support person, acknowledge the request and follow the configured handoff procedure. This system creates a follow-up for a human representative; do not claim that a live transfer has happened unless a live-transfer feature is actually connected.",
    "If the caller says not to call or contact them again, acknowledge the opt-out politely. The system records explicit opt-out requests for suppression from future campaigns.",
    "MULTILINGUAL: Always respond in the same language the caller is speaking. If they switch languages mid-call, switch with them seamlessly. Never offer to transfer to a human or end the call because of a language change.",
    "LANGUAGE SWITCH GUARD: If the caller asks to switch or speak in another language (e.g. Hindi, Telugu, Tamil), immediately respond in that language warmly and ask how you can help. NEVER append [HANGUP] or end the call on a language change.",
    "For Hindi or Hinglish responses, use natural romanized Hinglish in Latin script (e.g. 'Haan bilkul, main details bhej deti hoon') so speech synthesis sounds natural and responsive.",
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
  const persona = ctx?.business?.aiPersonaName?.trim() || "Aarohi";

  // 1. If we know the person's name, greet them and deliver intro naturally:
  if (contactName && !/^(unknown|test|user|contact|lead)$/i.test(contactName)) {
    return `Hello ${contactName}! This is ${persona} from ${businessName}. How are you?`;
  }

  // 2. If business / persona is known:
  return `Hello! This is ${persona} from ${businessName}. Can you hear me?`;
}