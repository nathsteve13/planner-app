import numpy as np,trimesh,scipy.ndimage as nd
from skimage import measure
from groups import P
d=np.load('dec/7163.npz');m=trimesh.Trimesh(d['v'],d['t'],process=False)
for g in('forearm','calves','trapezius','deltoids'):
    b=[np.load(f'dec/{i}.npz')['v'] for i in P if P[i][0]==g];b=np.vstack(b);print(g,b.min(0).round(),b.max(0).round())
h=3.;lo=m.bounds[0]-15;n=np.ceil((m.bounds[1]+15-lo)/h).astype(int)
p=trimesh.sample.sample_surface(m,9000000,seed=1)[0];V=np.zeros(n,bool);V[tuple(((p-lo)/h).round().astype(int).T)]=1
V=nd.binary_closing(V,iterations=2);F=np.stack([nd.binary_fill_holes(V[:,:,k]) for k in range(V.shape[2])],2);U=np.zeros((1,1,17),bool)|True;F=nd.binary_closing(np.pad(F,((0,0),(0,0),(9,9))),structure=U)[:,:,9:-9]|F;F=np.stack([nd.binary_fill_holes(F[:,:,k]) for k in range(F.shape[2])],2);F=nd.binary_opening(F,iterations=1)|V;print('fill',V.sum(),F.sum())
D=nd.distance_transform_edt(F)*h-nd.distance_transform_edt(~F)*h
K=np.zeros(n,bool)
for i,(g,nm) in P.items():
    if i=='7163' or nm.endswith('platysma'):continue
    e=np.load(f'dec/{i}.npz');q=trimesh.sample.sample_surface(trimesh.Trimesh(e['v'],e['t'],process=False),60000,seed=1)[0];K[tuple(((q-lo)/h).round().astype(int).T)]=1
dist,ix=nd.distance_transform_edt(~K,return_indices=True);A=np.clip(D[tuple(ix)],0,80);del ix
S0=(D>0)&(D<=h*1.8);w=S0*(dist*h<95);sg=2.2
B=nd.gaussian_filter(np.where(w,A,0).astype('f4'),sg)/np.maximum(nd.gaussian_filter(w.astype('f4'),sg),1e-3)
B=np.where(w,B,9.);_,ix=nd.distance_transform_edt(~S0,return_indices=True);O=B[tuple(ix)]
np.savez_compressed('off.npz',O=O.astype('f4'));np.savez_compressed('sdf.npz',D=D.astype('f4'),lo=lo,h=h)
