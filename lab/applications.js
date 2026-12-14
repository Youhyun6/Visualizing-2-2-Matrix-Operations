(function(root){
  'use strict';const M=root.LabMath;
  function covariance(points){
    const mean=points.reduce((s,p)=>M.add(s,p),[0,0]).map(n=>n/points.length),c=[0,0,0,0];
    for(const p of points){const [x,y]=M.sub(p,mean);c[0]+=x*x;c[1]+=x*y;c[2]+=x*y;c[3]+=y*y;}
    return {mean,matrix:c.map(n=>n/Math.max(1,points.length-1))};
  }
  function pca(points){
    const c=covariance(points),e=M.eigen(c.matrix);
    if(e.ok)return {...c,values:e.values.map(n=>Math.max(0,n)),basis:e.P};
    // Symmetric covariance still has an orthogonal eigenbasis when eigenvalues
    // are too close for the general-purpose diagonalization routine.
    const [xx,xy,,yy]=c.matrix,basis=M.rotation(Math.atan2(2*xy,xx-yy)/2);
    const values=[0,1].map(i=>{const v=M.col(basis,i);return Math.max(0,M.dot(v,M.apply(c.matrix,v)));});
    return {...c,values,basis};
  }
  function pseudoinverse(a){
    const d=M.svd(a),cutoff=d.values[0]*1e-12,values=d.values.map(n=>n>cutoff?1/n:0),matrix=M.mul(M.mul(M.transpose(d.Vt),[values[0],0,0,values[1]]),M.transpose(d.U));
    return {matrix,rank:values.filter(n=>n!==0).length,cutoff,svd:d};
  }
  function pcaData(){
    const points=[];for(let i=0;i<16;i++){const t=.18+i*.15,n=Math.sin(i*2.73)*.34;const p=[.84*t-.54*n,.54*t+.84*n];points.push(p,M.scale(p,-1));}return points;
  }
  root.LabApplications={covariance,pca,pseudoinverse,pcaData};
})(window);
