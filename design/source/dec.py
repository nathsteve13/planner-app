import trimesh,numpy as np,fast_simplification as fs,sys,os
from multiprocessing import Pool
from groups import P
D='/root/w/b3/repo/assets/BodyParts3D_data/stl/'
def f(i):
    m=trimesh.load(D+f'FMA{i}.stl');m.merge_vertices();v,t=m.vertices.astype('f4'),m.faces
    n0=len(t);target=60000 if i=='7163' else max(260,min(3000,int(m.area/45)))
    if n0>target: v,t=fs.simplify(v,t,target_count=target)
    np.savez(f'dec/{i}.npz',v=v,t=t);return i,n0,len(t),m.bounds.round().tolist()
if __name__=='__main__':
    with Pool(4) as p: r=p.map(f,sorted(P,key=lambda i:-os.path.getsize(D+f'FMA{i}.stl')),chunksize=1)
    for x in r[:6]:print(P[x[0]],x)
    print(sum(x[1] for x in r),sum(x[2] for x in r))
