import numpy as np,trimesh,scipy.ndimage as nd,fast_simplification as fs,gzip,base64,struct,sys
from skimage import measure
from groups import P
G=['','chest','deltoids','biceps','triceps','forearm','abs','trapezius','upper-back','lower-back','gluteal','quadriceps','hamstring','calves']
S=np.load('sdf.npz');D,lo,h=S['D'],S['lo'],float(S['h'])
X,Y,Z=[lo[a]+h*np.arange(D.shape[a]).reshape([-1 if b==a else 1 for b in range(3)]) for a in range(3)]
r=lambda v,a,b:np.clip((v-a)/(b-a),0,1)
off=nd.gaussian_filter(np.load('off.npz')['O'],1.2)+7;keep=np.maximum(r(Z,1395,1440),np.maximum(r(-Z,-110,-75),r(-Z,-835,-790)*r(np.abs(X),185,205)));off=off*(1-keep)+1.*keep
gro=r(-np.abs(X),-75,-40)*r(Z,690,740)*r(-Z,-900,-850)*r(-Y,60,95);off=off+44*gro
phi=nd.gaussian_filter(D-off,1.0);sm=nd.gaussian_filter(D-off,3.2);w=np.clip(gro*2,0,1);w=nd.gaussian_filter(w,3);phi=phi*(1-w)+sm*w
v,t,_,_=measure.marching_cubes(np.pad(phi,1,constant_values=-20),0);v=(v-1)*h+lo;inner=trimesh.Trimesh(v,t[:,::-1]);
cs=inner.split(only_watertight=False);inner=max(cs,key=lambda c:len(c.faces));
if inner.volume<0:inner.invert()
print('inner',len(inner.faces),round(inner.volume/1e6,1),'L')
def split_keep(m,f):return m
def NS(m):
    raw_.add(len(M));return m
raw_=set();M=[(0,inner)]
for i,(g,n) in P.items():
    if i=='7163' or n.endswith('platysma'):continue
    d=np.load(f'dec/{i}.npz');m=trimesh.Trimesh(d['v'],d['t'],process=True);
    if m.volume<0:m.invert()
    if 'latissimus' in n:
        sx=1 if m.centroid[0]>0 else -1;nr=np.array([sx,0,.6]);nr=nr/np.linalg.norm(nr);og=[0,0,1140]
        M.append((G.index('upper-back'),NS(m.slice_plane(og,nr))));M.append((G.index('lower-back'),NS(m.slice_plane(og,-nr))));continue
    M.append((G.index(g),m))
allm=trimesh.util.concatenate([m for _,m in M]);own=np.concatenate([np.full(len(m.faces),k) for k,(_,m) in enumerate(M)])
# visible from outside? rays from every triangle to many directions
from trimesh.ray.ray_pyembree import RayMeshIntersector
R=RayMeshIntersector(allm);n=64;k=np.arange(n)+.5;th=np.pi*(1+5**.5)*k;cz=(1-2*k/n)*.75;dirs=np.c_[np.cos(th)*np.sqrt(1-cz**2),np.sin(th)*np.sqrt(1-cz**2),cz]
C,N=allm.triangles_center,allm.face_normals;vis=np.zeros(len(C),int)
for d in dirs:
    s=np.where(N@d>.05)[0];hit=R.intersects_any(C[s]+N[s]*.6+d*.4,np.repeat(d[None],len(s),0));vis[s[~hit]]+=1
ok=vis>=2;print('visible',ok.sum(),'of',len(ok))
TT=int(sys.argv[1]) if len(sys.argv)>1 else 34000
parts=[];area=[];full=set()
off_=0
for q,(g,m) in enumerate(M):
    f=ok[off_:off_+len(m.faces)];off_+=len(m.faces)
    # grow the kept area by one ring, so borders stay hidden under neighbours
    if q in raw_:
        parts.append((g,m));area.append(m.area);full.add(len(parts)-1);continue
    vk=np.zeros(len(m.vertices),bool);vk[m.faces[f]]=1;f=vk[m.faces].any(1)
    s=m.submesh([np.where(f)[0]],append=True) if f.any() else None
    if s is None or len(s.faces)<12:continue
    parts.append((g,s));area.append(s.area)
area=np.array(area);out=[];
ip=0
for pi,((g,s),a) in enumerate(zip(parts,area)):
    b=TT*(.6 if g==0 and s.area==max(area) else .72*a/(area.sum()-area.max()))
    v,t=s.vertices.astype('f4'),s.faces
    b=max(int(b),40)
    if pi in full:v,t=trimesh.Trimesh(v,t).vertices.astype('f4'),trimesh.Trimesh(v,t).faces
    elif len(t)>b:v,t=fs.simplify(v,t,target_count=b,agg=5)
    out.append((g,v,t));
nv=sum(len(v) for _,v,_ in out);nt=sum(len(t) for *_,t in out);print('final',nv,nt,len(out));assert nv<65536
V=np.vstack([v for _,v,_ in out]);gr=np.concatenate([np.full(len(v),g,'u1') for g,v,_ in out]);b=np.cumsum([0]+[len(v) for _,v,_ in out]);T=np.vstack([t+b[i] for i,(_,_,t) in enumerate(out)])
z0,H=V[:,2].min(),np.ptp(V[:,2])*1.0;cy=(V[:,1].min()+V[:,1].max())/2+10
pos=np.c_[V[:,0]/H+.5,(V[:,2]-z0)/H,-(V[:,1]-cy)/H+.5]  # y up, front towards the viewer
# check: x mirrored? patient's right is -x; seen from the front it must be on the viewer's left
Q=np.clip(np.round(pos*65535),0,65535).astype(np.int64)
# order vertices along the triangles, for better compression
order=[];seen=np.full(nv,-1);
for i in T.ravel():
    if seen[i]<0:seen[i]=len(order);order.append(i)
order=np.array(order);Q=Q[order];gr=gr[order];T=seen[T]
dl=lambda a:np.diff(a,prepend=0).astype(np.int64)%65536
raw=struct.pack('<4sII',b'B3D1',len(Q),len(T))+b''.join(dl(Q[:,a]).astype('<u2').tobytes() for a in range(3))+gr.tobytes()+dl(T.ravel()).astype('<u2').tobytes()
z=gzip.compress(raw,9);print('raw',len(raw),'gz',len(z),'b64',len(z)*4//3)
open('model.js','w').write('const BODY3D="'+base64.b64encode(z).decode()+'";\n')
