import "dotenv/config";
import { readFile } from "node:fs/promises";
import path from "node:path";

const pdfPath = path.join(process.cwd(), "src", "data", "Warehouse.pdf");
const pdfBuffer = await readFile(pdfPath);

const sopText = `Forklift pre-operation safety check:
1. Wear high-visibility vest before operating the forklift.
2. Inspect the forklift exterior and forks for visible damage.
3. Check brakes before movement.
4. Confirm the aisle and path are clear before driving.`;

const uploadTarget = await requestJson("http://127.0.0.1:4000/api/files/upload-url", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    kind: "sop_pdf",
    filename: "Warehouse.pdf",
    contentType: "application/pdf",
    sizeBytes: pdfBuffer.byteLength,
  }),
});

const uploadResponse = await fetch(uploadTarget.uploadUrl, {
  method: "PUT",
  headers: {
    "Content-Type": "application/pdf",
  },
  body: new Uint8Array(pdfBuffer),
});

if (!uploadResponse.ok) {
  throw new Error(`PDF upload failed with HTTP ${uploadResponse.status}`);
}

const ingestion = await requestJson("http://127.0.0.1:4000/api/procedures/ingest", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    title: "Forklift Pre-Operation Safety Check",
    role: "Forklift Operator",
    sopObjectId: uploadTarget.objectId,
    sopText,
    procedureCode: `warehouse_pdf_verify_${Date.now()}`,
  }),
});

console.log(
  JSON.stringify(
    {
      uploadedObjectId: uploadTarget.objectId,
      procedureId: ingestion.procedure?.id ?? null,
      parsingStatus: ingestion.procedure?.parsing_status ?? null,
      extractedStepCount: Array.isArray(ingestion.steps) ? ingestion.steps.length : 0,
      firstStep: ingestion.steps?.[0]?.label ?? null,
    },
    null,
    2,
  ),
);

async function requestJson(url, init) {
  const response = await fetch(url, init);
  const rawBody = await response.text();

  if (!response.ok) {
    throw new Error(`Request to ${url} failed with HTTP ${response.status}: ${rawBody}`);
  }

  return JSON.parse(rawBody);
}
