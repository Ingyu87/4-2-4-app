export function escapeText(v){const node=document.createElement('span');node.textContent=String(v??'');return node.innerHTML}
