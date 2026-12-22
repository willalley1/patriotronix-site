import { pages } from "./pages";

/**
 * Body copy for the six service pages under /software. Titles, descriptions,
 * headings and preview images live in pages.ts under the same key.
 *
 * Timescales, scope and example work repeat what /software already says. Do not
 * add clients, results, prices or certifications here without the owner's facts.
 */
export type ServiceKey =
  | "customSoftware"
  | "tradingSoftware"
  | "embeddedFirmware"
  | "aiAutomation"
  | "dataDashboards"
  | "developerTools";

type Item = { title: string; text: string };

export type Service = {
  /** Short name, as listed on the homepage and /software. */
  name: string;
  timescale: string;
  lede: string;
  outcome: string;
  covers: readonly Item[];
  /** Engineering questions the written scope has to answer. */
  decisions: readonly Item[];
  send: readonly string[];
  example?: { tag: string; title: string; text: string; href?: "/meridian" };
  related: readonly ServiceKey[];
};

export const services: Record<ServiceKey, Service> = {
  customSoftware: {
    name: "Custom software",
    timescale: "4–10 weeks",
    lede: "Backend systems, APIs and web applications in Rust, C++ and TypeScript, for the part of the business that cannot quietly stop working.",
    outcome:
      "A working build, tests where they earn their keep, and a README that explains the failure modes.",
    covers: [
      {
        title: "Backend services and APIs",
        text: "Services with explicit error handling, typed interfaces and logs you can follow when something goes wrong.",
      },
      {
        title: "Web applications",
        text: "TypeScript front ends on top of a new backend or one you already run.",
      },
      {
        title: "Performance-sensitive components",
        text: "Rust or C++ for the piece where latency, memory or long uptime matters, with the rest left in the language your team knows.",
      },
    ],
    decisions: [
      {
        title: "What happens when a dependency is down?",
        text: "Retry, queue, degrade or stop. Each is right somewhere, and the choice shapes the design more than the language does.",
      },
      {
        title: "Replace it, or work around it?",
        text: "Rewriting one module is often cheaper than rewriting the system. The scope says which parts stay.",
      },
      {
        title: "Who runs it afterwards?",
        text: "A system your team has to operate should use tools your team can operate. That can rule out the more interesting option.",
      },
    ],
    send: [
      "What the system does today and who depends on it.",
      "The languages, databases and hosting already in place.",
      "The failure or limit that made this urgent.",
    ],
    example: {
      tag: "FLAGSHIP · INTERNAL",
      title: "Meridian's execution core",
      text: "Our own trading system runs on a Rust core that covers engine, risk, order management and execution: one binary, explicit failure paths.",
      href: "/meridian",
    },
    related: ["dataDashboards", "aiAutomation", "developerTools"],
  },

  tradingSoftware: {
    name: "Trading & market data",
    timescale: "6–12 weeks · audit first",
    lede: "Venue integrations, order execution, risk gates, backtesting infrastructure and market-data pipelines. We build the system; the strategy and the trading decisions stay yours.",
    outcome: "Instrumentation before strategy: you can see what the system did, and why, before it trades more.",
    covers: [
      {
        title: "Venue and exchange integrations",
        text: "Market data and order entry against venue APIs, including the disconnects, rate limits and rejected orders.",
      },
      {
        title: "Execution and risk gates",
        text: "Position limits, daily loss limits and a kill switch, checked before an order leaves the system.",
      },
      {
        title: "Market-data pipelines",
        text: "Quotes and books normalised across venues, with gap detection, recording and replay.",
      },
      {
        title: "Backtesting infrastructure",
        text: "Replay recorded data through the same code path that runs live, so a test exercises the real system.",
      },
    ],
    decisions: [
      {
        title: "How old is too old?",
        text: "Every quote needs a freshness limit, and the system needs a defined behaviour once data passes it.",
      },
      {
        title: "Whose clock counts?",
        text: "Venues stamp events differently. Picking one timestamp convention at the edge prevents a class of bugs that is painful to find later.",
      },
      {
        title: "What does the kill switch do to open orders?",
        text: "Stopping new orders, cancelling resting ones and closing positions are three different actions. The scope names which one the switch performs.",
      },
      {
        title: "Can a decision be reconstructed?",
        text: "If each gate records its input, threshold and outcome, an odd trade is a lookup instead of a debate.",
      },
    ],
    send: [
      "The venues and instruments involved, and whether you are live or on paper.",
      "What exists today: code, data feeds, order flow.",
      "The incident or limit behind the request, without credentials or account details.",
    ],
    example: {
      tag: "REPRESENTATIVE · CLIENT WITHHELD",
      title: "Market-data pipeline",
      text: "A venue-normalised quote and book pipeline with gap detection and replay. Problem: three feeds, three timestamp conventions, one confusing incident. Approach: normalise at the edge, record everything, alert on silence.",
    },
    related: ["customSoftware", "dataDashboards", "developerTools"],
  },

  embeddedFirmware: {
    name: "Embedded & firmware",
    timescale: "3–8 weeks",
    lede: "ESP32 and FreeRTOS firmware: sensor drivers, over-the-air updates and low-power design, for devices that have to keep going after they leave the bench.",
    outcome: "A device that survives a power cut and says what went wrong.",
    covers: [
      {
        title: "ESP32 and FreeRTOS firmware",
        text: "Task structure, watchdogs and memory use planned up front, so the device still behaves after weeks of uptime.",
      },
      {
        title: "Sensor drivers and local displays",
        text: "Drivers for the parts on your board, and an interface that keeps working when Wi-Fi does not.",
      },
      {
        title: "Over-the-air updates",
        text: "An update path that can fail halfway through and still leave a device that boots.",
      },
      {
        title: "Low-power design",
        text: "Sleep modes and wake sources set against a power budget, then measured on the hardware.",
      },
    ],
    decisions: [
      {
        title: "What survives a power cut?",
        text: "Which state is written to flash, how often, and what the device assumes when it wakes up. Flash wears out, so writing everything is not the answer.",
      },
      {
        title: "How does a bad update get undone?",
        text: "Two firmware slots and a health check after the first boot are the usual answer. They need flash space, so it is a decision for the start.",
      },
      {
        title: "How will you know why it rebooted?",
        text: "Recording the reset reason costs very little and turns a field report into something you can act on.",
      },
      {
        title: "How long must the battery last?",
        text: "The answer decides how often the radio wakes, which decides what the product can promise.",
      },
    ],
    send: [
      "The board or chip, and the sensors and radios on it.",
      "How the device is powered and where it will live.",
      "What it does now, what it should do, and how many you plan to build.",
    ],
    example: {
      tag: "REPRESENTATIVE · CLIENT WITHHELD",
      title: "Bench instrumentation",
      text: "ESP32 firmware for a sensor rig: drivers, OTA updates and a local display that keeps working when Wi-Fi does not. Problem: readings that could not be trusted after a reboot. Approach: write state to flash, log the boot reason, show it.",
    },
    related: ["dataDashboards", "customSoftware", "developerTools"],
  },

  aiAutomation: {
    name: "AI & LLM automation",
    timescale: "2–6 weeks",
    lede: "Retrieval over your own documents, document-processing pipelines and agent workflows, with a person in the loop wherever a wrong answer is expensive.",
    outcome: "A system that is honest about its confidence.",
    covers: [
      {
        title: "Retrieval over your documents (RAG)",
        text: "Answers drawn from your own material, with the source shown so a reader can check it.",
      },
      {
        title: "Document pipelines",
        text: "Extracting, classifying and routing information from files that arrive in inconsistent shapes.",
      },
      {
        title: "Agent workflows",
        text: "Multi-step tasks with defined tools, limits on what they may change, and a log of what they did.",
      },
      {
        title: "Human review",
        text: "A queue for the uncertain cases, designed so that checking one is faster than doing it from scratch.",
      },
    ],
    decisions: [
      {
        title: "What does a wrong answer cost?",
        text: "A bad draft is an inconvenience; a bad payment is not. The cost decides where a person has to approve.",
      },
      {
        title: "How will you measure it?",
        text: "A set of real examples with known answers comes first. Without one, nobody can tell whether a change made things better.",
      },
      {
        title: "Which data may leave your systems?",
        text: "This settles which models and hosting are possible, so it is asked before anything is designed.",
      },
      {
        title: "Does it need a model at all?",
        text: "Some of these jobs are a rule and a spreadsheet. If yours is, the scope says so.",
      },
    ],
    send: [
      "The task, who does it now, and roughly how often.",
      "A description of the inputs. Leave out customer data in a first email.",
      "What happens today when somebody gets it wrong.",
    ],
    related: ["dataDashboards", "customSoftware", "developerTools"],
  },

  dataDashboards: {
    name: "Dashboards & data viz",
    timescale: "2–5 weeks",
    lede: "Internal tools, real-time operational views and reporting, built around the decision somebody has to make while looking at the screen.",
    outcome: "A screen that is readable at three in the morning.",
    covers: [
      {
        title: "Real-time operational views",
        text: "Live state for systems, devices or processes, with stale data marked as stale.",
      },
      {
        title: "Internal tools",
        text: "Screens for the work now done in a shared spreadsheet, with permissions and a history of changes.",
      },
      {
        title: "Reporting",
        text: "Recurring numbers produced the same way every time, each with a definition people agree on.",
      },
    ],
    decisions: [
      {
        title: "What does someone do after looking?",
        text: "If no number on the page changes what anyone does, it belongs in a report, not on the wall.",
      },
      {
        title: "How fresh does it need to be?",
        text: "Real-time costs more to build and to run than every five minutes. Many decisions only need the second.",
      },
      {
        title: "What does it show when the feed stops?",
        text: "A dashboard that keeps displaying the last good value is worse than a blank one. Ours say when the data is old.",
      },
    ],
    send: [
      "Who looks at the screen, and what they decide from it.",
      "Where the data lives now.",
      "The report or spreadsheet it would replace, described rather than attached.",
    ],
    example: {
      tag: "FLAGSHIP · INTERNAL",
      title: "Meridian's signal board",
      text: "The board on the Meridian page shows the approach: every gate, its counts and its reject reasons, and a display that dims and prints STALE when updates stop. It runs on illustrative data.",
      href: "/meridian",
    },
    related: ["embeddedFirmware", "tradingSoftware", "aiAutomation"],
  },

  developerTools: {
    name: "Tools & utilities",
    timescale: "1–4 weeks",
    lede: "Command-line tools, file converters, licence servers and desktop utilities. Small software with a clear job, finished properly.",
    outcome: "One job, done properly, with a man page.",
    covers: [
      {
        title: "Command-line tools",
        text: "Predictable flags, useful exit codes and output that other scripts can read.",
      },
      {
        title: "Converters and migrations",
        text: "Moving data between formats, with a report of anything that did not convert cleanly.",
      },
      {
        title: "Licence servers",
        text: "Issuing and checking licences for software you sell, including what happens when a customer is offline.",
      },
      {
        title: "Desktop utilities",
        text: "Small applications for a task that a web page handles badly, such as local files or attached hardware.",
      },
    ],
    decisions: [
      {
        title: "Which machines does it run on?",
        text: "Operating systems, versions and whether users can install software decide how it is built and packaged.",
      },
      {
        title: "What if it is interrupted?",
        text: "A tool that changes files should be safe to stop and run again. That is much easier to design in than to add.",
      },
      {
        title: "Who updates it?",
        text: "Small tools outlive their authors. The handover covers how to build a release, not only how to run one.",
      },
    ],
    send: [
      "The job in one sentence, with a sample input and the output you want.",
      "Who will run it, and on what.",
      "Whether it is for your team or for your customers.",
    ],
    related: ["customSoftware", "embeddedFirmware", "aiAutomation"],
  },
};

/** Listing order on /software. */
export const serviceKeys: readonly ServiceKey[] = [
  "customSoftware",
  "tradingSoftware",
  "embeddedFirmware",
  "aiAutomation",
  "dataDashboards",
  "developerTools",
];

export const servicePath = (key: ServiceKey) => pages[key].path;
