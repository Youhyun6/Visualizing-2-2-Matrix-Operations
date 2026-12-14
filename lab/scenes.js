(function(root){
  'use strict';const M=root.LabMath;
  const colors={first:'#137d73',second:'#7955bb',x:'#213d54',output:'#bb5c28',muted:'#8797a7',probe:'#b47b13'};
  const channel=i=>i?colors.second:colors.first;
  const world=value=>({space:'world',value:[...value]}),basis=(value,b)=>({space:'basis',value:[...value],basis:[...b]});
  function plane(id,title,kind,subtitle=''){
    return {id,title,kind,subtitle,arrows:[],lines:[],polygons:[],grids:[],circles:[],squares:[],basis:[...M.I],extent:[4,4]};
  }
  function arrow(p,id,value,label,color=colors.x,extra={}){p.arrows.push({id,ref:p.kind==='COORDINATE SPACE'?{space:'coordinates',value:[...value]}:world(value),label,color,...extra});return p;}
  function axes(p,b,prefix,extra={}){for(let i=0;i<2;i++)arrow(p,`${prefix}-${i}`,M.col(b,i),`${prefix}${i?'₂':'₁'}`,channel(i),{category:'newBasis',...extra});p.basis=[...b];return p;}
  function grid(p,b,opacity=.5){p.grids.push({matrix:[...b],opacity});return p;}
  function shapes(p,matrix=M.I,extra={}){p.circles.push({matrix:[...matrix],...extra});p.squares.push({matrix:[...matrix],...extra});return p;}
  function components(p,b,c,prefix='b',opacity=1){
    const p1=M.scale(M.col(b,0),c[0]),p2=M.scale(M.col(b,1),c[1]),total=M.add(p1,p2);
    p.polygons.push({points:[[0,0],p1,total,p2],color:colors.first,opacity:.06*opacity,category:'components'});
    arrow(p,'component-1',p1,`${M.fmt(c[0])}${prefix}₁`,colors.first,{category:'components',opacity,width:3});
    arrow(p,'component-2',total,`${M.fmt(c[1])}${prefix}₂`,colors.second,{from:p1,category:'components',opacity,width:3});
    if(p.kind!=='COORDINATE SPACE'){
      p.arrows[p.arrows.length-2].ref=basis([c[0],0],b);
      p.arrows[p.arrows.length-1].ref=basis(c,b);
    }
    p.lines.push({from:[0,0],to:p2,color:colors.second,dash:true,opacity:.5*opacity,category:'components'},{from:p2,to:total,color:colors.first,dash:true,opacity:.5*opacity,category:'components'});
    p.components={basis:[...b],coordinates:[...c],world:total};return p;
  }
  function bounds(vectors,padding=1.2){const b=[2,2];vectors.forEach(v=>v.forEach((n,i)=>b[i]=Math.max(b[i],Math.abs(n))));return b.map(n=>n*padding);}
  function shapeExtent(a){return [[Math.hypot(a[0],a[1]),Math.hypot(a[2],a[3])],M.apply(a,[1,1]),M.col(a,0),M.col(a,1)];}
  function passiveBounds(b,x,others=[]){const points=[x,...others,M.col(b,0),M.col(b,1)];for(let i=0;i<=24;i++){const f=M.passiveFrame(b,x,i/24);points.push(M.scale(M.col(f.basis,0),f.coordinates[0]),M.scale(M.col(f.basis,1),f.coordinates[1]));}return bounds(points);}
  function relation(a,b,c,x){return {A:[...a],B:[...b],C:[...c],M:M.represented(a,b,c),input:M.coords(b,x),output:M.coords(c,M.apply(a,x))};}
  const matrixHTML=a=>`<span class="lab-matrix">${a.map((n,i)=>`<span class="channel-${i%2}">${M.fmt(n)}</span>`).join('')}</span>`;
  const vectorHTML=v=>`<span class="lab-vector">${v.map((n,i)=>`<span class="channel-${i}">${M.fmt(n)}</span>`).join('')}</span>`;
  root.LabScenes={colors,channel,world,basis,plane,arrow,axes,grid,shapes,components,bounds,shapeExtent,passiveBounds,relation,matrixHTML,vectorHTML};
  root.LabModes={};
})(window);
