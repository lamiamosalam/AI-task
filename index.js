require('dotenv').config();
const fs = require('fs');
const readline = require('readline');
const { OpenAI } = require('openai');

if (!process.env.OPENAI_API_KEY) {
  console.error('API key missing');
  process.exit(1);
}

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

function ask(q) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(r => rl.question(q, a => { rl.close(); r(a); }));
}

async function captureInput() {
  console.log('Write text and finish with a line containing **');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  let buff = [];
  for await (const line of rl) {
    if (line.trim() === '**') {
      rl.close();
      break;
    }
    buff.push(line);
  }
  return buff.join('\n');
}

async function run() {
  const mode = await ask('Select: 1) Paste text  2) Load file\nChoice: ');
  let payload = '';

  if (mode.trim() === '1') {
    payload = await captureInput();
  } else if (mode.trim() === '2') {
    const p = await ask('File path: ');
    try { payload = fs.readFileSync(p.trim(), 'utf8'); }
    catch (e) { console.error('Cannot read file:', e.message); process.exit(1); }
  } else {
    console.error('Invalid option');
    process.exit(1);
  }

  if (!payload.trim()) {
    console.error('Empty input');
    process.exit(1);
  }

  console.log('\nProcessing summary...\n');

  const sys = 'Summarize text into precisely three short sentences.';
  const usr = `Summarize into 3 concise sentences. Output only the summary.\n\n${payload}`;

  try {
    const res = await client.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        { role: 'system', content: sys },
        { role: 'user', content: usr }
      ],
      max_tokens: 200,
      temperature: 0.3
    });

    const out = res.choices?.[0]?.message?.content?.trim() || '';
    console.log('Original chars:', payload.length);
    console.log('Summary chars:', out.length);
    console.log('\nSummary:\n');
    console.log(out);

    if (res.usage) {
      console.log('\nTokens:');
      console.log('prompt:', res.usage.prompt_tokens);
      console.log('completion:', res.usage.completion_tokens);
      console.log('total:', res.usage.total_tokens);
    } else {
      console.log('\nNo token usage info.');
    }
  } catch (err) {
    console.error('API error:', err.message || err);
    process.exit(1);
  }
}

run();
