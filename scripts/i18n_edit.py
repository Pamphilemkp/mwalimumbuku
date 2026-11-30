import re, os
os.chdir('/home/user/mwalimumbuku')
CRE=re.compile(r'^\s*(export\s+)?(default\s+)?(async\s+)?function\s+[A-Z]\w*|^\s*(export\s+)?const\s+[A-Z]\w*\s*(:[^=]*)?=\s*(\(|memo|forwardRef|function|async)')
def ensure_hook(lines, idx, name):
    j=idx
    while j>=0 and not CRE.match(lines[j]): j-=1
    if j<0: raise SystemExit('no component for line %d'%(idx+1))
    buf=''.join(l+'\n' for l in lines[j:j+40]); paren=0; seen=False; pos=None
    for n,ch in enumerate(buf):
        if ch=='(': paren+=1; seen=True
        elif ch==')': paren-=1
        elif ch=='{' and paren==0 and seen: pos=n;break
    bl=j+buf[:pos].count('\n')
    for q in range(bl+1,bl+30):
        m=re.search(r'const \{([^}]*)\} = useLanguage\(\);',lines[q])
        if m:
            if not re.search(r'\b%s\b'%name,m.group(1)):
                lines[q]=lines[q].replace(m.group(0),'const { %s, %s } = useLanguage();'%(m.group(1).strip(),name))
            return 0
    indent=re.match(r'\s*',lines[bl+1]).group(0) or '  '
    lines.insert(bl+1,indent+'const { %s } = useLanguage();'%name); return 1
def ensure_import(src, path):
    if re.search(r"import \{[^}]*useLanguage[^}]*\} from",src): return src
    L=src.split('\n'); last=max(n for n,x in enumerate(L) if x.startswith('import ') or re.match(r"^\} from ",x))
    L.insert(last+1,"import { useLanguage } from '%s';"%path); return '\n'.join(L)
def edit(f, pairs, path='@/src/i18n/LanguageContext', name='tx'):
    s=open(f).read()
    lines=s.split('\n'); touched=[]
    for old,new in pairs:
        hit=False
        for i,l in enumerate(lines):
            if old in l:
                lines[i]=l.replace(old,new); touched.append(i); hit=True
        if not hit: print('MISSING',f,old[:60])
    # insert hooks bottom-up so indices stay valid
    for i in sorted(set(touched),reverse=True):
        ensure_hook(lines,i,name)
    s=ensure_import('\n'.join(lines),path)
    open(f,'w').write(s)
