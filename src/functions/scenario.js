// Copyright (c) Microsoft Corporation. All rights reserved.
// Licensed under the MIT License.

const { app } = require("@azure/functions");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const templatePath = path.join(__dirname, "..", "Pages", "scenario-template.html");
const scenarioHtmlTemplate = fs.readFileSync(templatePath, "utf8");
const localTestTemplatePath = path.join(__dirname, "..", "Pages", "scenario-local-test.html");
const scenarioLocalTestHtmlTemplate = fs.readFileSync(localTestTemplatePath, "utf8");

const storage = new Map();
let latestRunId = null;
const COLUMNS = [
  "typeOfChange",
  "month",
  "year",
  "plant",
  "lineOrProduct",
  "changeValue",
];
const MAX_DISPLAY_ROWS = 15;

function normalizeRow(row) {
  const source = row && typeof row === "object" ? row : {};
  const normalized = {};

  for (const key of COLUMNS) {
    const value = source[key];
    normalized[key] = value === null || value === undefined ? "" : String(value);
  }

  return normalized;
}

function computeRows(rows) {
  const normalizedRows = Array.isArray(rows) ? rows.map(normalizeRow) : [];
  const outputRows = normalizedRows.map((row) => ({
    ...row,
    totalStringLength: COLUMNS.reduce((sum, key) => sum + row[key].length, 0),
  }));

  return {
    raw: { rows: normalizedRows },
    output: { rows: outputRows },
  };
}

function getBaseUrl(req) {
  const forwardedProto = req.headers.get("x-forwarded-proto");
  const forwardedHost = req.headers.get("x-forwarded-host");

  if (forwardedProto && forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }

  const host = req.headers.get("host") || "localhost:7071";
  const protocol = host.includes("localhost") || host.startsWith("127.0.0.1") ? "http" : "https";
  return `${protocol}://${host}`;
}

async function scenarioStart(req) {
  const runId = crypto.randomUUID();
  const baseUrl = getBaseUrl(req);
  const dialogUrl = `${baseUrl}/api/scenarioBuilder?runId=${encodeURIComponent(runId)}`;

  storage.set(runId, {
    raw: { rows: [] },
    output: { rows: [] },
    updatedAt: new Date().toISOString(),
  });
  latestRunId = runId;

  return {
    status: 200,
    jsonBody: {
      runId,
      dialogUrl,
      title: "Scenario Analysis",
      buttonTitle: "Open Scenario Analysis",
      followUpPrompt: "After you click Run in the popup and close it, ask: show scenario results",
    },
  };
}

async function scenarioBuilder(req) {
  const runId = req.query.get("runId") || "";
  const safeRunId = JSON.stringify(String(runId));
  const html = scenarioHtmlTemplate.replace("__RUN_ID_PLACEHOLDER__", safeRunId);

  return {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
    body: html,
  };
}

async function scenarioLocalTest() {
  return {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
    body: scenarioLocalTestHtmlTemplate,
  };
}

async function scenarioCompute(req, context) {
  const runId = req.query.get("runId");
  if (!runId) {
    return {
      status: 400,
      jsonBody: {
        error: "Missing required query parameter: runId",
      },
    };
  }

  let body;
  try {
    body = await req.json();
  } catch (error) {
    context.log(`Invalid JSON body for runId ${runId}:`, error);
    return {
      status: 400,
      jsonBody: {
        error: "Request body must be valid JSON with shape { rows: [...] }",
      },
    };
  }

  const result = computeRows(body && body.rows);
  storage.set(runId, {
    ...result,
    updatedAt: new Date().toISOString(),
  });
  latestRunId = runId;

  return {
    status: 200,
    jsonBody: result,
  };
}

async function scenarioResults() {
  const source = (latestRunId && storage.get(latestRunId)) || { raw: { rows: [] }, output: { rows: [] } };
  const totalRows = source.raw.rows.length;
  const displayedRows = Math.min(totalRows, MAX_DISPLAY_ROWS);

  return {
    status: 200,
    jsonBody: {
      totalRows,
      displayedRows,
      raw: { rows: source.raw.rows.slice(0, MAX_DISPLAY_ROWS) },
      output: { rows: source.output.rows.slice(0, MAX_DISPLAY_ROWS) },
    },
  };
}

app.http("scenarioStart", {
  methods: ["POST", "GET"],
  authLevel: "anonymous",
  route: "scenario/start",
  handler: scenarioStart,
});

app.http("scenarioBuilder", {
  methods: ["GET"],
  authLevel: "anonymous",
  route: "scenarioBuilder",
  handler: scenarioBuilder,
});

app.http("scenarioLocalTest", {
  methods: ["GET"],
  authLevel: "anonymous",
  route: "scenario/localTest",
  handler: scenarioLocalTest,
});

app.http("scenarioCompute", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "scenario/compute",
  handler: scenarioCompute,
});

app.http("scenarioResults", {
  methods: ["GET"],
  authLevel: "anonymous",
  route: "scenario/results",
  handler: scenarioResults,
});
