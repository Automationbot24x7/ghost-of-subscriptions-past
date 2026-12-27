import {chromium} from 'playwright-core';
import {fileURLToPath} from 'node:url';
export const url = new URL('../index.html',import.meta.url).href;
export const output = name => fileURLToPath(new URL('../evidence/'+name,import.meta.url));
export async function launch() {
  return chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']});
}
