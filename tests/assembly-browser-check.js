const results=[];
function check(name,fn){try{if(!fn())throw Error('false');results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.message});}}
const panel=document.getElementById('assemblyPanel');
const before=JSON.stringify(qaState);
const res=HAssembly.build(qaState);
panel.innerHTML='<style>'+HAssembly.CSS+'</style><div class="assembly-toolbar"></div><div class="assembly-hint"></div><div class="assembly-viewport"><div class="assembly-sheet print-surface">'+res.svg+'</div></div><table class="data-table"><tbody>'+res.labels.map(l=>'<tr data-assembly-ref="'+l.refDes+'"><td><button class="assembly-part-btn">'+l.no+'</button></td><td>'+l.text+'</td></tr>').join('')+'</tbody></table>';
const viewOptions = { projectKey: 1, diagramBounds: res.diagramBounds };
HAssemblyView.init(panel, viewOptions);
const viewport=panel.querySelector('.assembly-viewport'),svg=panel.querySelector('.assembly-sheet>svg');
const button = (id) => panel.querySelector('[data-assembly-action="' + id + '"]');
const zoomWidth = () => svg.getBoundingClientRect().width;
const close = (a, b) => Math.abs(a - b) < 1;
const key = (name) => viewport.dispatchEvent(new KeyboardEvent('keydown', {
  key: name, bubbles: true, cancelable: true
}));
function contains(inside, outer) {
  return inside.left >= outer.left - 1 && inside.top >= outer.top - 1 &&
         inside.right <= outer.right + 1 && inside.bottom <= outer.bottom + 1;
}

const diagram = svg.querySelector('.as-diagram-content');
check('drawing fit centers the drawing within the viewport', () =>
  diagram && contains(diagram.getBoundingClientRect(), viewport.getBoundingClientRect()));
const drawingWidth = zoomWidth();
button('fit-page').click();
const fitWidth = zoomWidth();
check('full page fit keeps the entire SVG in view', () =>
  contains(svg.getBoundingClientRect(), viewport.getBoundingClientRect()));
check('drawing fit uses more space than page fit', () => drawingWidth > fitWidth);
check('fit mode is exposed to assistive technology', () =>
  button('fit-page').getAttribute('aria-pressed') === 'true');
button('zoom-in').click();
check('zoom in increases drawing', () => zoomWidth() > fitWidth);
button('zoom-out').click();
check('zoom out returns scale', () => close(zoomWidth(), fitWidth));
button('actual').click();
check('100 percent drawing units', () => close(zoomWidth(), svg.viewBox.baseVal.width));
key('-');
check('keyboard zoom', () => zoomWidth() < svg.viewBox.baseVal.width);
key('0');
check('0 fits the full page', () => close(zoomWidth(), fitWidth));
key('1');
check('1 fits the drawing', () => close(zoomWidth(), drawingWidth));

const first = panel.querySelector('[data-assembly-ref]');
first.querySelector('button').click();
check('list selection highlights matching symbol', () =>
  !!svg.querySelector('.as-sym.assembly-selected,.as-part.assembly-selected'));
const other = svg.querySelectorAll('.as-sym,.as-part')[1];
other.dispatchEvent(new MouseEvent('click', { bubbles: true }));
check('drawing selection highlights matching list row', () =>
  panel.querySelector('tr.assembly-selected').dataset.assemblyRef === other.dataset.ref);
button('focus-part').click();
check('focus part centers the selected symbol and moves keyboard focus', () =>
  document.activeElement === viewport && contains(other.getBoundingClientRect(), viewport.getBoundingClientRect()));
const focusWidth = zoomWidth();
HAssemblyView.init(panel, viewOptions);
check('render preserves part selection and zoom', () =>
  close(zoomWidth(), focusWidth) && !!panel.querySelector('tr.assembly-selected'));
key('+');
check('reinitialization retains a single keyboard listener', () =>
  close(zoomWidth(), focusWidth * 1.25));
key('Escape');
check('Escape clears selection and disables the focus control', () =>
  !panel.querySelector('.assembly-selected') && button('focus-part').disabled);
HAssemblyView.init(panel, { ...viewOptions, projectKey: 2 });
check('opening another project clears view state', () =>
  button('fit-drawing').getAttribute('aria-pressed') === 'true' && button('focus-part').disabled);
check('drawing interactions preserve project', () => JSON.stringify(qaState) === before);
check('text inside SVG viewBox',()=>{const v=svg.viewBox.baseVal;return [...svg.querySelectorAll('text')].every(t=>{const b=t.getBBox();return b.x>=v.x-1&&b.y>=v.y-1&&b.x+b.width<=v.x+v.width+1&&b.y+b.height<=v.y+v.height+1})});
const labels=[...svg.querySelectorAll('.as-seg-text,.as-conn-ref,.as-conn-ref-sm,.as-note:not(.as-doc-note)')];
const collisions=[];
for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++){const a=labels[i].getBBox(),b=labels[j].getBBox();if(Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)>1&&Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)>1)collisions.push([labels[i].textContent,labels[j].textContent]);}
check('annotation text does not overlap',()=>collisions.length===0);



document.getElementById("qa").style.cssText="position:fixed;right:32px;top:140px;max-width:650px;background:#fff;padding:16px;z-index:50;font-size:12px;border:1px solid #ccd";

const stress=[];
function fixture(n,chain){const s=HSchema.createEmpty();const c=[];for(let i=0;i<n;i++)c.push(HSchema.addConnector(s,{refDes:'J'+(i+1),pinCount:Math.max(2,n),name:'Konektör '+(i+1)+' — sensör arayüzü'}));for(let i=1;i<n;i++){const a=chain?c[i-1]:c[0];HSchema.addWire(s,{endA:{kind:'connector',refId:a.id,pinId:HSchema.signalPins(a)[i].id},endB:{kind:'connector',refId:c[i].id,pinId:HSchema.signalPins(c[i])[0].id},lengthMm:50+i*40,sleeveType:i%2?'braid':'none'});}return s;}
for(const [name,state] of [['star12',fixture(12,false)],['chain10',fixture(10,true)]]){
 const out=HAssembly.build(state);const box=document.createElement('div');box.style.cssText='position:absolute;left:-20000px;width:1800px;height:1500px';box.innerHTML=out.svg;document.body.appendChild(box);const sv=box.querySelector('svg');const v=sv.viewBox.baseVal;const ts=[...sv.querySelectorAll('text')];
 const inside=ts.every(t=>{const b=t.getBBox();return b.x>=v.x-1&&b.y>=v.y-1&&b.x+b.width<=v.x+v.width+1&&b.y+b.height<=v.y+v.height+1});
 const ls=[...sv.querySelectorAll('.as-seg-text,.as-conn-ref,.as-conn-ref-sm,.as-note:not(.as-doc-note)')];let overlaps=[];
 for(let i=0;i<ls.length;i++)for(let j=i+1;j<ls.length;j++){const a=ls[i].getBBox(),b=ls[j].getBBox();if(Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)>1&&Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)>1)overlaps.push([ls[i].textContent,ls[j].textContent]);}
 stress.push({name,inside,overlaps});check(name+' text inside drawing',()=>inside);check(name+' annotations do not overlap',()=>overlaps.length===0);box.remove();
}
{
  const state = HSchema.createEmpty();
  const connector = HSchema.addConnector(state, { refDes: 'J-Motion', pinCount: 5 });
  const terminals = Array.from({ length: 5 }, (_, index) => HSchema.addTerminal(state, { refDes: 'E' + (index + 1) }));
  const wires = terminals.map((terminal, index) => HSchema.addWire(state, {
    endA: { kind: 'connector', refId: connector.id, pinId: connector.pins[index].id },
    endB: { kind: 'terminal', refId: terminal.id }, lengthMm: 270 + index * 10
  }));
  HSchema.addWireGroup(state, { type: 'bundle', sleeveType: 'heatshrink', wireIds: wires.map(wire => wire.id) });
  const locked = 'connector:' + connector.id;
  const movable = 'terminal:' + terminals[0].id;
  HAssembly.setLayoutLock(state, locked, { x: 176, y: 300 }, true);
  HSchema.setAssemblyPosition(state, movable, { x: 670, y: 180 });
  const initial = JSON.stringify(state);
  const drawing = HAssembly.build(state, { trace: true, editable: true });
  const target = document.createElement('div');
  document.body.appendChild(target);
  target.innerHTML = '<style>' + HAssembly.CSS + '</style><div class="assembly-toolbar"></div>' +
    '<div class="assembly-viewport"><div class="assembly-sheet">' + drawing.svg + '</div></div>';
  let proposal;
  HAssemblyView.init(target, {
    projectKey: 'motion',
    diagramBounds: drawing.diagramBounds,
    sections: () => HAssembly.sectionRoutes(state, 'tr'),
    layout: {
      manual: true, locked: HAssembly.layoutLocks(state),
      plan: (keys, strategy) => HAssembly.layoutPlan(state, keys, strategy, { trace: true, editable: true }),
      commitPlan: plan => { proposal = plan; return HAssembly.commitLayoutPlan(state, plan); },
      move: (key, point) => HSchema.setAssemblyPosition(state, key, point)
    }
  });
  target.querySelector('[data-assembly-action="bundle-section"]').click();
  const section = target.querySelector('.assembly-section');
  check('shared trunk has five conductors and one recorded covering', () =>
    section.querySelectorAll('.assembly-section-wires li').length === 5 &&
    section.querySelectorAll('.assembly-section-layer').length === 1);
  const switchPath = section.querySelector('[data-assembly-section-position]');
  switchPath.value = 1;
  switchPath.dispatchEvent(new Event('input', { bubbles: true }));
  check('moving the cut point onto one terminal leg reduces the visible wire count to one', () =>
    section.querySelectorAll('.assembly-section-wires li').length === 1);
  target.querySelector('[data-assembly-action="auto-layout"]').click();
  check('automatic placement previews without modifying locked or manual model state', () =>
    !!target.querySelector('dialog[open]') && JSON.stringify(state) === initial);
  target.querySelector('[data-assembly-action="apply-layout-plan"]').click();
  check('applying the preview keeps locked position and restores an unlocked automatic position', () =>
    proposal?.moved === 1 && state.assemblyLayout.positions[locked]?.x === 176 &&
    !Object.hasOwn(state.assemblyLayout.positions, movable));
  target.remove();
}
document.getElementById('qa').textContent=JSON.stringify({passed:results.filter(r=>r.passed).length,failed:results.filter(r=>!r.passed),collisions,stress},null,2);
