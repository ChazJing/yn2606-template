import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
test('source config contains no old photos, signature or independent tree music',()=>{
 const config=JSON.parse(readFileSync('content/config.json','utf8'));
 assert.equal(config.photos.length,0);assert.equal(config.signature,'');assert.equal(config.music,null);
 assert.equal(config.playMusicOnFirstInteraction,false);
});
test('site build contains separate acts and reuses the original tree', {skip:!existsSync('public/tree/index.html')},()=>{
 const main=readFileSync('public/index.html','utf8'),tree=readFileSync('public/tree/index.html','utf8');
 assert(main.includes('id="welcome"')&&main.includes('id="newyear"')&&main.includes('id="tree"'));
 assert(main.includes('id="music"')&&main.includes(' loop'));
 assert(tree.includes('<xmas-tree')&&tree.includes('/api/tree')&&tree.includes('yn2606-tree'));
 assert(!tree.includes('class="signature-71"'));
 assert(!/<button[^>]*data-action="share"/.test(tree));
 assert.equal(existsSync('public/music.m4a'),existsSync('content/media/music.m4a'));assert(readdirSync('public/tree/assets').length>0);
});
