import cv2,numpy as np,sys
# Per-video: board-region motion energy at 30fps + audio onset times -> timing of spins/landings.
vids={'gates':'/mnt/user-data/uploads/7ddf259c-gates_of_olympus_gameplay.mp4','ganja':'/mnt/user-data/uploads/f74f50eb-ganja_snail_gameplay.mp4','bandit':'/mnt/user-data/uploads/le_bandit_gameplay.mp4'}
for k,p in vids.items():
    cap=cv2.VideoCapture(p);prev=None;m=[]
    while True:
        ok,f=cap.read()
        if not ok:break
        h,w=f.shape[:2];g=cv2.cvtColor(cv2.resize(f[int(h*.1):int(h*.85),int(w*.25):int(w*.75)],(160,120)),cv2.COLOR_BGR2GRAY)
        if prev is not None:m.append(float(np.mean(cv2.absdiff(g,prev))))
        prev=g
    m=np.array(m);active=m>4
    # segments of continuous motion (gaps <0.25s merged)
    segs=[];s=None;gap=0
    for i,a in enumerate(active):
        if a:
            if s is None:s=i
            gap=0
        elif s is not None:
            gap+=1
            if gap>7:segs.append((s,i-gap));s=None;gap=0
    if s is not None:segs.append((s,len(m)))
    a=np.frombuffer(open(f'/home/claude/ref/{k}.pcm','rb').read(),np.int16).astype(np.float32)
    env=np.sqrt(np.convolve(a*a,np.ones(160)/160,'same'))[::80]  # 10ms
    d=np.diff(env);thr=np.percentile(d,99.3);ons=[i/100 for i in range(1,len(d)) if d[i]>thr and d[i-1]<=thr]
    print(k,'motion segments (s):',[(round(a/30,2),round((b-a)/30,2)) for a,b in segs if b-a>6])
    print(k,'audio onsets n=',len(ons),'first:',[round(x,2) for x in ons[:40]])
