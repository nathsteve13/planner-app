import re
rows=[l.rstrip('\n').split('\t') for l in open('/root/w/b3/parts.txt',encoding='utf8',errors='replace')]
have=set(open('/root/w/b3/have.txt').read().split())
R=[('chest',r'pectoralis major'),('deltoids',r'deltoid'),('biceps',r'biceps brachii|brachialis|coracobrachialis'),('triceps',r'triceps brachii'),
('forearm',r'brachioradialis|carpi|pronator teres|extensor digitorum$|extensor digiti minimi$|flexor digitorum superficialis|flexor digitorum profundus|extensor pollicis|abductor pollicis longus|flexor pollicis longus|extensor indicis|palmaris'),
('abs',r'rectus abdominis|external oblique|serratus anterior'),('trapezius',r'(left|right) trapezius'),('upper-back',r'latissimus|rhomboid|teres m|infraspinatus|supraspinatus'),
('lower-back',r'iliocostalis (lumb|thor)|longissimus thor|multifidus|spinalis thoracis'),('gluteal',r'gluteus (max|med)|tensor fasciae'),
('quadriceps',r'rectus femoris|vastus|sartorius'),('hamstring',r'biceps femoris|semitend|semimemb'),('calves',r'gastrocnemius|soleus'),
('',r'sternocleido|adductor (longus|brevis|magnus)|gracilis|tibialis anterior|fibularis (longus|brevis)|extensor digitorum longus|calcaneal tendon|iliotibial tract|patella$|sternohyoid|platysma|pectineus|semispinalis capitis|splenius|^skin$|extensor hallucis longus|flexor digitorum longus|scalen|levator scap')]
P={}
for r in rows:
    i=r[0].replace('FMA','')
    if i in have:
        for g,p in R:
            if re.search(p,r[1]): P[i]=(g,r[1]);break
if __name__=='__main__':
    import collections;c=collections.Counter(v[0] for v in P.values());print(len(P),c);print([v[1] for v in P.values() if v[0]==''])
    open('/root/w/b3/files.txt','w').write('\n'.join(f'assets/BodyParts3D_data/stl/FMA{i}.stl' for i in P))
