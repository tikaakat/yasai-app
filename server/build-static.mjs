/* public/ のファイルを Worker に組み込むための下ごしらえ。
   wrangler の build で自動実行され、server/static.gen.js を作る（git には入れない） */
import {readdirSync, readFileSync, writeFileSync, statSync} from 'node:fs';
import {join, extname, relative} from 'node:path';

const root = new URL('../public/', import.meta.url).pathname;
const BIN = {'.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon'};
const TYPES = {'.txt': 'text/plain; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml'};
const files = {};
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (TYPES[extname(p)]) files['/' + relative(root, p)] = {type: TYPES[extname(p)], body: readFileSync(p, 'utf8')};
    else if (BIN[extname(p)]) files['/' + relative(root, p)] = {type: BIN[extname(p)], b64: readFileSync(p).toString('base64')};
  }
})(root);
writeFileSync(new URL('./static.gen.js', import.meta.url), `export default ${JSON.stringify(files)};\n`);
console.log('static files:', Object.keys(files).join(', '));
