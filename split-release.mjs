import {createPublicKey,verify} from 'node:crypto';
// Release-only signatures for the second trial. The providers did not sign these records.
const key=createPublicKey({type:'spki',format:'der',key:Buffer.from("MCowBQYDK2VwAyEAgCPhtljdyOR4QyENLWr+KOvg3x2iiyE9b3FcCToQJgg=",'base64')});
const signatures=["K6632Y2j26d+Shr6iNZz/dj7Dfn2J6n5M/BtDGzv/mv18W6qVE62TJgwZT5NuEdnXdJxAURe66ovkdu8ka1/Ag==","KN9pSLapFncVsYInTN0EbK1asztzxVUhqxDC6gb/zVFdvNLUkKzq1cnlkLbKTwRNaUim/I6IsvahodISD9rgAw=="];
export function matchesSplit(trace,timing){
  return [trace,timing].every((bytes,i)=>verify(null,Buffer.from(bytes),key,Buffer.from(signatures[i],'base64')));
}
