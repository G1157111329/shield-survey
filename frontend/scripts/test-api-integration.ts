/**
 * SK API Integration Test — validates the full pipeline with real SK backend
 * Usage: npx tsx src/scripts/test-api-integration.ts
 */

import { SKToSJSConverter, convertAnswerToSK } from "../adapter/SKToSJSConverter";
import type { SKSchema } from "../adapter/SKToSJSConverter";

const API_BASE = "http://localhost:1991";
const TEST_PROJECT_ID = "UcOzg7";

async function main() {
  console.log("=== SK API Integration Test ===\n");

  // 1. Load real survey from SK API
  console.log(`[1] Loading project ${TEST_PROJECT_ID} from ${API_BASE}...`);
  const loadRes = await fetch(`${API_BASE}/api/public/loadProject`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: TEST_PROJECT_ID }),
  });

  if (!loadRes.ok) {
    console.error(`❌ Failed to load project: HTTP ${loadRes.status}`);
    process.exit(1);
  }

  const loadData = await loadRes.json();
  if (loadData.code !== 200) {
    console.error(`❌ API error: ${JSON.stringify(loadData)}`);
    process.exit(1);
  }

  console.log(`✅ Project loaded: "${loadData.data.name}" (status: ${loadData.data.status})`);

  // 2. Extract SK schema
  const skSchema: SKSchema = loadData.data.survey;
  console.log(`\n[2] SK Schema structure:`);
  console.log(`    Root type: ${skSchema.type}`);
  console.log(`    Title: ${skSchema.title}`);
  console.log(`    Children: ${skSchema.children?.length || 0}`);
  if (skSchema.children) {
    for (const child of skSchema.children) {
      console.log(`    - [${child.type}] ${child.id}: ${child.title}`);
      if (child.children) {
        for (const opt of child.children) {
          console.log(`      • [${opt.type || 'option'}] ${opt.id}: ${opt.title}`);
        }
      }
    }
  }

  // 3. Convert to SurveyJS JSON
  console.log(`\n[3] Converting to SurveyJS JSON...`);
  const converter = new SKToSJSConverter();
  const sjsResult = converter.convert(skSchema);

  console.log(`    Pages: ${sjsResult.pages.length}`);
  for (const page of sjsResult.pages) {
    console.log(`    Page "${page.title}": ${page.elements.length} elements`);
    for (const el of page.elements) {
      console.log(`      - [${el.type}] ${el.name}: ${el.title || '(no title)'}`);
      if (el.choices) {
        const choices = el.choices as { value: string; text: string }[];
        console.log(`        choices: ${choices.map(c => c.text || c.value).join(', ')}`);
      }
    }
  }

  // 4. Validate SurveyJS JSON is valid
  console.log(`\n[4] Validating SurveyJS JSON structure...`);
  // Check all elements have required fields
  let valid = true;
  for (const page of sjsResult.pages) {
    for (const el of page.elements) {
      if (!el.type || !el.name) {
        console.error(`❌ Invalid element: ${JSON.stringify(el)}`);
        valid = false;
      }
    }
  }
  if (valid) {
    console.log(`✅ All elements have valid type and name`);
  }

  // 5. Simulate answer submission
  console.log(`\n[5] Simulating answer submission...`);
  const testAnswer = {
    t1: "a1",  // 选择了选项A
    t2: "测试文本内容",
  };

  const skAnswer = convertAnswerToSK(testAnswer, "test_openid_123");
  console.log(`    Answer payload: ${JSON.stringify(skAnswer)}`);

  const saveRes = await fetch(`${API_BASE}/api/public/saveAnswer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      projectId: TEST_PROJECT_ID,
      answer: skAnswer,
      tempSave: 1,
    }),
  });

  const saveData = await saveRes.json();
  if (saveData.code === 200) {
    console.log(`✅ Answer submitted successfully! Answer ID: ${saveData.data}`);
  } else {
    console.error(`❌ Answer submission failed: ${JSON.stringify(saveData)}`);
  }

  // 6. Summary
  console.log(`\n=== Integration Test Summary ===`);
  console.log(`SK API connectivity: ✅`);
  console.log(`Schema conversion: ${valid ? '✅' : '❌'}`);
  console.log(`Answer submission: ${saveData.code === 200 ? '✅' : '❌'}`);
  console.log(`Full pipeline: ${valid && saveData.code === 200 ? '✅ PASSED' : '❌ FAILED'}`);
}

main().catch(err => {
  console.error("Integration test failed:", err);
  process.exit(1);
});
