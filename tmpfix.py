import pathlib
p=pathlib.Path(r"C:\ricoz project\frontend\app\(app)\installations\[id]\page.tsx")
s=p.read_text(encoding='utf-8')
old='''import { useParams, useRouter } from "next/navigation";'''
new='''import { useParams, useRouter } from "next/navigation";'''
if old not in s:
    old='''import { useParams } from "next/navigation";'''
    if old in s:
        s=s.replace(old, '''import { useParams, useRouter } from "next/navigation";''')
        p.write_text(s,encoding='utf-8'); print('fixed')
    else:
        print('no')
else:
    print('ok')
