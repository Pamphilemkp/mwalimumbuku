import re, subprocess, sys, json, os
os.chdir('/home/user/mwalimumbuku')
pairs = json.loads(subprocess.check_output(['node','-e',"import('./scripts/i18n-pairs.mjs').then(m=>console.log(JSON.stringify(m.PAIRS)))"]))
M = {}
for fr,en in pairs:
    M.setdefault(fr,(fr,en)); M.setdefault(en,(fr,en))
def dec(s): return s.replace('&apos;',"'").replace("\\'","'").replace('&amp;','&').replace('&quot;','"')
def lit(s): return '"'+s.replace('\\','\\\\').replace('"','\\"')+'"'
def call(p): return 'tr(%s, %s)'%(lit(p[0]),lit(p[1]))
SKIPATTR=('className','href','key','id','name','type','value','htmlFor','variant','size','to','src','autoComplete','inputMode','role','target','rel','pattern','accept','width','height','viewBox','fill','d','style','data-testid')
files = sys.argv[1:]
for f in files:
    lines = open(f).read().split('\n'); changed=set()
    for i,l in enumerate(lines):
        t=l.strip()
        if t.startswith(('import','//','*','/*')): continue
        o=l
        def jsx(m):
            txt=m.group(1); core=txt.strip()
            if core and dec(core) in M and len(core)>1:
                lead=txt[:len(txt)-len(txt.lstrip())]; trail=txt[len(txt.rstrip()):]
                return '>'+lead+'{'+call(M[dec(core)])+'}'+trail+'<'
            return m.group(0)
        l=re.sub(r'>([^<>{}]+)<',jsx,l)
        def attr(m):
            if m.group(1) in SKIPATTR: return m.group(0)
            v=dec(m.group(2))
            if v in M: return m.group(1)+'={'+call(M[v])+'}'
            return m.group(0)
        l=re.sub(r'\b([a-zA-Z][\w-]*)="([^"{}]+)"',attr,l)
        def toast(m):
            v=dec(m.group(3))
            if v in M: return m.group(1)+call(M[v])+m.group(4)
            return m.group(0)
        l=re.sub(r'(toast\.(?:error|success|info|warning)\()([\'"`])([^\'"`$\\]+)\2(\)|,)',lambda m:(m.group(1)+call(M[dec(m.group(3))])+m.group(4)) if dec(m.group(3)) in M else m.group(0),l)
        if 'toast.' in l or 'errorMessage(' in l:
            def anylit(m):
                v=dec(m.group(2))
                return call(M[v]) if v in M and 'tr(' not in l[max(0,m.start()-3):m.start()] else m.group(0)
            l=re.sub(r"(['\"])((?:[^'\"\\]|\\.)+)\1",anylit,l)
        if l!=o: lines[i]=l; changed.add(i)
    if not changed: continue
    # hook insertion
    starts=set()
    cre=re.compile(r'^\s*(export\s+)?(default\s+)?(async\s+)?function\s+[A-Z]\w*|^\s*(export\s+)?const\s+[A-Z]\w*\s*(:[^=]*)?=\s*(\(|memo|forwardRef|function|async)')
    for i in changed:
        j=i
        while j>=0 and not cre.match(lines[j]): j-=1
        if j<0: print('NO COMPONENT',f,i+1); continue
        starts.add(j)
    uses_ctx = False
    for j in sorted(starts,reverse=True):
        text='\n'.join(lines[j:j+40]); depth=0; pos=None; started=False
        k=0
        # find body brace
        buf=''.join(l+'\n' for l in lines[j:j+40]); paren=0; ang=0; seen_params=False; idx=None
        for n,ch in enumerate(buf):
            if ch=='(': paren+=1; seen_params=True
            elif ch==')': paren-=1
            elif ch=='{' and paren==0 and seen_params:
                # check preceded by ': ' type annotation? accept
                idx=n;break
        if idx is None: print('NO BODY',f,j+1); continue
        upto=buf[:idx]; bl=j+upto.count('\n')
        if re.search(r'=>\s*\($',upto.rstrip()) : print('EXPR BODY',f,j+1); continue
        window='\n'.join(lines[bl+1:bl+25])
        m=re.search(r'const \{([^}]*)\} = useLanguage\(\);',window)
        if m:
            if not re.search(r'\btr\b',m.group(1)):
                for q in range(bl+1,bl+25):
                    if 'useLanguage()' in lines[q] and re.search(r'const \{([^}]*)\} = useLanguage',lines[q]):
                        lines[q]=re.sub(r'const \{([^}]*?)\s*\} = useLanguage',lambda mm:'const { '+mm.group(1).strip()+', tr } = useLanguage',lines[q],1); break
        else:
            indent=re.match(r'\s*',lines[bl+1]).group(0) or '  '
            lines.insert(bl+1,indent+'const { tr } = useLanguage();')
    src='\n'.join(lines)
    if 'useLanguage' in src and not re.search(r"import \{[^}]*useLanguage[^}]*\} from",src):
        imp="@/features/landing/language" if f.startswith('features/public') or f.startswith('features/landing') else "@/src/i18n/LanguageContext"
        # insert after last import line
        L=src.split('\n'); last=max(n for n,x in enumerate(L) if x.startswith('import ') or re.match(r"^\} from ",x))
        L.insert(last+1,"import { useLanguage } from '%s';"%imp); src='\n'.join(L)
    open(f,'w').write(src); print('updated',f,len(changed))
