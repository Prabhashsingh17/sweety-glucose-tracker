# Interview walkthrough (understand before submitting)

1. User signup karta hai. Browser Express ko name/email/password bhejta hai. bcrypt password ko hash karta hai. PostgreSQL user save karta hai; API JWT return karti hai.
2. Reading bhejne par React token header mein bhejta hai. Backend token verify karta hai, value/date/slot validate karta hai, aur database mein authenticated user ID ke saath insert karta hai.
3. PostgreSQL unique constraint duplicate slot rokti hai. 4 enumerated slots hain, isliye 5th valid slot mumkin nahi. Sirf UI validation par rely karna unsafe hota.
4. Report selected date ke hisaab se range banata hai; user ID aur range ke andar records read karta hai. Values se count, minimum, maximum aur average nikalta hai. Blank data ka average null hai, zero nahi.
5. Edit/delete SQL mein ID aur authenticated user ID dono match hone chahiye. Kisi aur ka ID guess karke bhi uski reading modify nahi ho sakti.

Practice questions:
- JWT aur bcrypt ka role alag kyun hai?
- Database unique constraint ko frontend validation ke saath kyun use kiya?
- Selected date 15 January ho toh previous-month report ka range kya hoga?
- Postman se doosre user ki reading delete karne par 404 kyun?
- Empty report ka average null kyun?

AI assistance: this starter implementation was produced with AI support; review every file, run it yourself, and describe your own changes and decisions honestly. Do not represent unperformed manual work as your own.
