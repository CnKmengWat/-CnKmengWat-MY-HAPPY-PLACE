NAN PARTY — Litmatch-inspired PWA + Supabase
1) Supabase URL និង Publishable Key ត្រូវបានដាក់ក្នុង config.js រួចហើយ។
2) ចូល Supabase > SQL Editor > New query។
3) បើកឯកសារ supabase_schema.sql ក្នុង ZIP នេះ ចម្លង SQL ទាំងអស់ទៅ SQL Editor រួចចុច Run។
4) បើក Authentication > Providers > Email ហើយបើក Email provider។
5) Upload folder នេះទាំងមូលទៅ HTTPS hosting។
6) បើក website លើ Android Chrome > ⋮ > Install app / Add to Home screen។

មុខងារដែលភ្ជាប់ក្នុង App៖ Email/Password signup & login, profile record,
shared chat messages និង Realtime message updates។

ចំណាំ៖ Room voice/audio call, friend matching, posts, likes/comments, gifts,
ranking, shop, push notifications និង moderation មិនទាន់ភ្ជាប់ backend ទេ។
កុំដាក់ service_role key ឬ Database password ក្នុង config.js។
