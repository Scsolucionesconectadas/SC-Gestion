// Geometry is shared with the offline product guide. The second path is the moving layer.
const signs={
  dashboard:[0,'M3 4h17v17H3zm24 23h17v17H27z','M27 4h17v17H27zM3 27h17v17H3z'],
  prospects:[2,'M4 43V32a16 16 0 0 1 32 0v11zM9 13a11 11 0 1 0 22 0a11 11 0 1 0-22 0','M29 19a14 14 0 1 0 0 28a14 14 0 1 0 0-28'],
  pipeline:[1,'M3 5h11v37H3zM34 5h11v27H34z','M18 5h12v19H18zM3 28h11v14H3z'],
  followups:[4,'M4 6h39v35H4z','M4 6h39v10H4zm28 16a12 12 0 1 1-.01 0'],
  budgets:[3,'M6 3h23l10 11v31H6zm7 17v4h16v-4zm0 9v4h11v-4z','M27 3v13h13zm6 24a10 10 0 1 1-.01 0'],
  clients:[5,'M8 3h34v42H8zm7 33h20a10 10 0 0 0-20 0zm10-24a6 6 0 1 0 .01 0','M3 7h9v10H3zm0 13h9v9H3zm0 12h9v9H3z'],
  communications:[0,'M2 9h44v32H2z','M2 9h44L24 30z'],
  projects:[2,'M3 5h15l8 8h18v28H3z','M11 18h36L37 42H1z'],
  tasks:[1,'M5 4h33v40H5z','M9 24l7-7 8 8L40 8l7 7-23 24z'],
  support:[0,'M4 4h40v30H21L9 45V34H4z','M10 12h28v7H10zm0 11h16v6H10z'],
  documents:[4,'M3 10h29v35H3z','M14 3h22l9 10v25H14zm7 14v4h17v-4zm0 8v4h13v-4z'],
  agenda:[2,'M5 8h37v36H5zM11 3h6v12h-6zM30 3h6v12h-6z','M5 8h37v11H5zm7 17h8v8h-8zm14 0h8v8h-8z'],
  orders:[4,'M8 7h32v37H8zm7 10v5h18v-5zm0 10v5h14v-5z','M15 3h18v10H15zm21 20 10 9-12 13H24V35z'],
  stock:[3,'M3 13l21-11 21 11v23L24 47 3 36z','M3 13l21 11 21-11L24 2zm21 11v23l21-11V13z'],
  sales:[1,'M3 24 25 3h19v19L22 44zM34 9a4 4 0 1 0 .01 0','M3 24l10-10 19 20-10 10z'],
  pos:[2,'M6 4h36v24H6zm6 6v12h24V10zM3 34h42v10H3z','M11 24h26l8 11H3z'],
  purchases:[5,'M2 4h11l5 23h24l-2 6H13L7 11H2zm17 32a5 5 0 1 0 .1 0m16 0a5 5 0 1 0 .1 0','M13 10h33l-5 17H17z'],
  billing:[0,'M6 4h36v41l-6-4-6 4-6-4-6 4-6-4-6 4z','M12 11h24v6H12zm0 11h14v6H12zm16 9h8v6h-8z'],
  treasury:[1,'M4 38h40v6H4zM8 17h7v18H8zm12 0h8v18h-8zm13 0h7v18h-7z','M1 16 24 2l23 14z'],
  contracts:[4,'M4 24a20 20 0 1 1 6 14l8-8a9 9 0 1 0-3-6z','M1 20h21L11 33z'],
  employees:[2,'M6 6h36v36H6zm18 5a7 7 0 1 0 .01 0','M10 40a14 13 0 1 1 28 0z'],
  team:[5,'M3 43a13 13 0 1 1 26 0zM6 16a10 10 0 1 0 20 0a10 10 0 1 0-20 0','M20 43a13 13 0 1 1 26 0zM24 16a9 9 0 1 0 18 0a9 9 0 1 0-18 0'],
  reports:[3,'M4 28h10v16H4zm15-11h10v27H19zM34 4h10v40H34z','M4 28h10v16H4zm15-11h10v11H19z'],
  agents:[4,'M24 2 31 17 46 24 31 31 24 46 17 31 2 24 17 17z','M36 1l3 7 7 3-7 3-3 7-3-7-7-3 7-3zM14 24l10-10 10 10-10 10z'],
  portal:[0,'M3 5h42v32H3zM16 42h16v3H16z','M9 12h30v19H9zm11 3v13l12-7z'],
  settings:[5,'M4 8h40v7H4zm0 22h40v7H4z','M16 2a10 10 0 1 0 .01 0M32 24a10 10 0 1 0 .01 0'],
  platform:[0,'M3 19h18v25H3zM25 3h19v41H25z','M8 26h8v6H8zm22-16h9v6h-9zm0 12h9v6h-9z']
};
export function moduleSign(key){
  const [idx,a,b]=Object.hasOwn(signs,key)?signs[key]:signs.dashboard;
  const [ink,light]=[['#2053b1','#17becb'],['#00756f','#66cb91'],['#973d68','#ff8061'],['#c75324','#ffb036'],['#6246ac','#43a6e4'],['#123c66','#16b7a7']][idx];
  return `<svg viewBox="0 0 48 48" aria-hidden="true" class="module-sign"><path d="${a}" fill-rule="evenodd" fill="${ink}"/><path d="${b}" fill-rule="evenodd" fill="${light}" opacity=".94"/></svg>`;
}
