# NAN PARTY — Google Play និង Apple App Store

## ស្ថានភាព
- Web App/PWA ដើមស្ថិតនៅ root។
- Capacitor ត្រូវបានរៀបចំជាស្រទាប់សម្រាប់ Android និង iOS។
- App ID បណ្តោះអាសន្ន៖ `com.nanparty.app`។ ត្រូវបញ្ជាក់មុនបង្កើត release ដំបូង ព្រោះ App ID មិនគួរប្តូរក្រោយបោះផ្សាយ។

## តម្រូវការបង្កើត Native Projects
- Node.js 22 ឬថ្មីជាងនេះ
- Android Studio និង Android SDK សម្រាប់ Android
- macOS និង Xcode សម្រាប់បង្កើត/ចុះហត្ថលេខា iOS build

## ពាក្យបញ្ជា
```bash
npm install
npx cap add android
npx cap add ios
npm run cap:sync
```

បន្ទាប់មក៖
- Android៖ `npm run cap:open:android` ហើយបង្កើត Android App Bundle (.aab)
- iOS៖ `npm run cap:open:ios` ហើយ Archive/Upload តាម Xcode

## មុនដាក់ Store ត្រូវបំពេញ
- សាកល្បង Login/Signup, LiveKit microphone/speaker, ចូល/ចាកចេញបន្ទប់, audio background/interruptions និង push notifications លើឧបករណ៍ពិត។
- កំណត់ native microphone permission និងសេចក្តីពន្យល់ជាភាសាសមស្រប។
- រៀបចំ Privacy Policy, Terms, Support contact និង Account Deletion in-app + web request.
- រៀបចំ Report/Block user និង moderation សម្រាប់សារ/មាតិកាដែលអ្នកប្រើបង្កើត។
- រៀបចំ Store icon, screenshots, description, age rating, Data Safety និង App Privacy disclosures។
- បង្កើត demo account សម្រាប់ App Review ដោយមានមាតិកាគំរូ និង backend ដំណើរការ។

## ចំណាំ
នេះជាការរៀបចំ project files ប៉ុណ្ណោះ មិនទាន់មាន Android/iOS native project, signed build ឬ Store submission ទេ។ ការបង្កើត iOS archive ត្រូវការ Mac ដែលមាន Xcode។
