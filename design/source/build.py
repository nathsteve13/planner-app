import json,re
rd=lambda f:open(f).read()
h='''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Planner app design</title>
<meta name="claude:search" content="A playable phone app design for an offline daily planner that works like a city building game. Each goal is a building, and finished tasks add blocks. It has a today page with three moods, milestones, evaluation notes, a gym tracker with a 3D body, results with a standard, and JSON import. All data is a sample. Also called a UI prototype or clickable mockup.">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400..800&family=Unbounded:wght@600&display=swap">
<style>
'''+rd('style.css')+'''</style></head><body>
<div id="app"><main id="view"></main><nav id="tabs" aria-label="Main"></nav><div id="shade"><div id="sheet" role="dialog" aria-modal="true" tabindex="-1" style="outline:0"></div></div><div id="toast" role="status"></div><div id="fx" aria-hidden="true"></div></div>
<script>
// 3D body: BodyParts3D, (c) The Database Center for Life Science licensed under CC Attribution 4.0 International. Changed: reduced, joined and coloured.
'''+rd('model.js')+rd('body3d.js')+''''''+rd('data.js')+rd('scene.js')+rd('figs.js')+rd('motion.js')+'''
document.getElementById('tabs').innerHTML='<i id="ind"></i>'+[['today','Today'],['plan','Milestones'],0,['notes','Evaluate'],['gym','Gym']].map(x=>x?`<button class="t" data-a="tab" data-v="${x[0]}">${I[x[0]=='notes'?'note':x[0]]}${x[1]}</button>`:`<button class="plus" data-a="plus" aria-label="Add">${I.plus}</button>`).join('');
'''+rd('app.js')+'''</script></body></html>'''
open('index.html','w').write(h);print(len(h))
