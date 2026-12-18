# Open Skills

[English](../README.md) | हिन्दी

[![जाँच की स्थिति](https://github.com/pkray2012/open-skills/actions/workflows/validate.yml/badge.svg)](https://github.com/pkray2012/open-skills/actions/workflows/validate.yml)
[![पहले योगदान के लिए उपयुक्त इश्यू](https://img.shields.io/github/issues/pkray2012/open-skills/good%20first%20issue?label=good%20first%20issues&color=7057ff)](https://github.com/pkray2012/open-skills/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22)
[![पुल रिक्वेस्ट का स्वागत है](https://img.shields.io/badge/PRs-welcome-brightgreen)](../CONTRIBUTING.md)
[![MIT लाइसेंस](https://img.shields.io/github/license/pkray2012/open-skills)](../LICENSE)

Open Skills समुदाय का बनाया हुआ **Claude स्किल्स** का संग्रह है। हर स्किल एक छोटा फ़ोल्डर है, जिसमें Claude को कोई एक काम अच्छी तरह करने के निर्देश मिलते हैं। मसलन, बैठक के नोट्स से अगले कामों की सूची बनाना, किसी बेतरतीब CSV फ़ाइल को साफ़ करना या किसी Dockerfile की समीक्षा करना।

हर स्किल के निर्देश एक Markdown फ़ाइल (`SKILL.md`) में होते हैं। साथ में उदाहरण भी दिए जा सकते हैं। **योगदान देने के लिए प्रोग्रामिंग जानना ज़रूरी नहीं है।** अगर आप जानते हैं कि कोई काम अच्छी तरह कैसे किया जाता है, तो आप उसके लिए स्किल लिख सकते हैं।

> ओपन सोर्स में पहली बार योगदान दे रहे हैं? यह प्रोजेक्ट इसी को ध्यान में रखकर बनाया गया है। **good first issue** लेबल वाले हर इश्यू में काम छोटा होता है, उसका दायरा साफ़ होता है और उसकी समीक्षा जल्दी होती है। शुरुआत के लिए [5 मिनट में योगदान दें](#contribute-in-5-minutes) पढ़ें।

## स्किल्स

### लेखन और संचार

| स्किल | यह क्या करती है |
|---|---|
| [meeting-notes-to-actions](../skills/meeting-notes-to-actions/SKILL.md) | बैठक के कच्चे नोट्स या बातचीत की लिखित प्रति से फैसले, अगले काम, हर काम की ज़िम्मेदारी और अनसुलझे सवाल निकालती है। |
| [review-reply-writer](../skills/review-reply-writer/SKILL.md) | ग्राहकों की समीक्षाओं के लिए आत्मीय और स्वाभाविक जवाब लिखती है। शिकायतों का जवाब भी संयम से देती है। |
| [social-post-repurposer](../skills/social-post-repurposer/SKILL.md) | एक लेख, न्यूज़लेटर या बातचीत की लिखित प्रति से X के लिए थ्रेड, LinkedIn के लिए पोस्ट और Instagram के लिए कैप्शन बनाती है। |
| [faq-builder](../skills/faq-builder/SKILL.md) | सहायता के लिए आए ईमेल, चैट, समीक्षाओं या किसी उत्पाद के पेज से अक्सर पूछे जाने वाले सवालों और जवाबों को विषय के अनुसार व्यवस्थित करती है। ज़रूरत हो तो FAQ स्कीमा भी बनाती है। |
| [presentation-outliner](../skills/presentation-outliner/SKILL.md) | किसी विषय या नोट्स से प्रस्तुति की रूपरेखा बनाती है। हर स्लाइड के लिए ऐसा शीर्षक सुझाती है जो मुख्य बात बताए, साथ ही प्रमुख बिंदु और दृश्य सामग्री भी सुझाती है। |

### व्यवसाय और मार्केटिंग

| स्किल | यह क्या करती है |
|---|---|
| [seo-meta-writer](../skills/seo-meta-writer/SKILL.md) | खोज परिणामों के लिए सटीक पेज शीर्षक और मेटा विवरण लिखती है, जो पाठकों को क्लिक करने के लिए प्रेरित करें। |
| [listing-description-writer](../skills/listing-description-writer/SKILL.md) | मार्केटप्लेस और बुकिंग साइटों पर उत्पाद या संपत्ति की लिस्टिंग के लिए केवल वास्तविक तथ्यों के आधार पर विवरण लिखती है। |
| [spreadsheet-formula-helper](../skills/spreadsheet-formula-helper/SKILL.md) | Excel और Google Sheets के फ़ॉर्मूले लिखती है, समझाती है और उनमें गलतियाँ सुधारती है। |

### डेटा और गोपनीयता

| स्किल | यह क्या करती है |
|---|---|
| [csv-cleanup](../skills/csv-cleanup/SKILL.md) | CSV में कॉलम के नाम, तारीखें और संख्याएँ सुव्यवस्थित करती है। दोहराई गई और खाली पंक्तियाँ साफ़ करती है और हर बदलाव की रिपोर्ट देती है। |
| [pii-redactor](../skills/pii-redactor/SKILL.md) | टेक्स्ट या लॉग साझा करने से पहले उनमें मौजूद नाम, ईमेल पते, फ़ोन नंबर और अन्य निजी जानकारी छिपाती है। |

### कोडिंग

| स्किल | यह क्या करती है |
|---|---|
| [commit-message-writer](../skills/commit-message-writer/SKILL.md) | बदलावों के विवरण या Git के diff से Conventional Commits प्रारूप में एक स्पष्ट कमिट संदेश लिखती है। |
| [pr-description-writer](../skills/pr-description-writer/SKILL.md) | diff से पुल रिक्वेस्ट का विवरण तैयार करती है, जिसमें बदलाव का कारण, परीक्षणों के नतीजे और समीक्षकों के लिए टिप्पणियाँ होती हैं। |
| [readme-writer](../skills/readme-writer/SKILL.md) | कोड और प्रोजेक्ट के संक्षिप्त विवरण के आधार पर README लिखती या सुधारती है। |
| [error-explainer](../skills/error-explainer/SKILL.md) | किसी त्रुटि या स्टैक ट्रेस को सरल भाषा में समझाती है, संभावित कारण पहचानती है और सुधार सुझाती है। |
| [unit-test-writer](../skills/unit-test-writer/SKILL.md) | प्रोजेक्ट की मौजूदा शैली में सामान्य स्थितियों, सीमांत मामलों और त्रुटियों के लिए केंद्रित यूनिट टेस्ट लिखती है। |
| [merge-conflict-helper](../skills/merge-conflict-helper/SKILL.md) | Git में मर्ज या रीबेस के दौरान टकराव सुलझाती है ताकि दोनों तरफ़ के बदलावों का उद्देश्य बना रहे। |
| [dockerfile-reviewer](../skills/dockerfile-reviewer/SKILL.md) | Dockerfile की समीक्षा करते समय इमेज का आकार, बिल्ड की गति और सुरक्षा जाँचती है और सुधरा हुआ संस्करण सुझाती है। |
| [sql-query-reviewer](../skills/sql-query-reviewer/SKILL.md) | SQL क्वेरी में गलत नतीजों या धीमे प्रदर्शन का कारण बनने वाली समस्याएँ ढूँढती है और सुधरी हुई क्वेरी सुझाती है। |
| [changelog-writer](../skills/changelog-writer/SKILL.md) | कमिट संदेशों या मर्ज की गई पुल रिक्वेस्ट के शीर्षकों से उपयोगकर्ताओं के लिए Keep a Changelog प्रारूप में एक प्रविष्टि लिखती है। |

जिस स्किल की आपको ज़रूरत है, वह यहाँ नहीं है? [नया इश्यू खोलें](https://github.com/pkray2012/open-skills/issues/new/choose) या [ज़रूरी स्किल्स की सूची](../CONTRIBUTING.md#wanted-skills) में से कोई स्किल चुनें।

## स्किल का इस्तेमाल कैसे करें

**Claude ऐप्स में** अपनी स्किल की ZIP फ़ाइल बनाएँ। अगर आपके प्लान में कस्टम स्किल की सुविधा है, तो उसे कस्टम स्किल के रूप में अपलोड करें। अपलोड करने की जगह के बारे में [Claude के सहायता केंद्र](https://support.claude.com) में जानकारी मिलेगी।

```bash
git clone https://github.com/pkray2012/open-skills
cd open-skills
python3 scripts/package_skill.py meeting-notes-to-actions   # इससे dist/meeting-notes-to-actions.zip बनती है
```

**Claude Code में** अपने सभी प्रोजेक्ट के लिए स्किल का फ़ोल्डर `~/.claude/skills/` में कॉपी करें। केवल एक प्रोजेक्ट में इस्तेमाल करने के लिए उसे उस प्रोजेक्ट के `.claude/skills/` फ़ोल्डर में कॉपी करें।

```bash
cp -r skills/commit-message-writer ~/.claude/skills/
```

Claude हर स्किल का `description` पढ़कर तय करता है कि उसका इस्तेमाल कब करना है। स्किल का नाम लेने की ज़रूरत नहीं है। बस काम बताएँ, जैसे “मेरे स्टेज किए गए बदलावों के लिए कमिट संदेश लिखें।”

<a name="contribute-in-5-minutes"></a>

## 5 मिनट में योगदान दें

1. [good first issue](https://github.com/pkray2012/open-skills/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) लेबल वाला इश्यू चुनें और उस पर `/take` कमेंट करें। बॉट आपको वह इश्यू सौंप देगा और अगले कदम बताएगा।
2. रिपॉज़िटरी को फ़ोर्क करें। नई स्किल के लिए `skills/_template/` को `skills/<your-skill-name>/` में कॉपी करें और `SKILL.md` में निर्देश लिखें। अगर इश्यू किसी मौजूदा फ़ाइल के बारे में है, तो उसमें बताए गए बदलाव करें।
3. `python3 scripts/validate_skills.py` और `python3 -m unittest discover -s tests` चलाएँ।
4. पुल रिक्वेस्ट खोलें और उसके विवरण में `Closes #<issue>` लिखें। एक मेंटेनर हर पुल रिक्वेस्ट की समीक्षा करता है।

योगदान देने के पूरे निर्देश [CONTRIBUTING.md](../CONTRIBUTING.md) में हैं।

## फ़ोल्डर और फ़ाइलें

```
skills/
  <skill-name>/
    SKILL.md            # अनिवार्य: फ़्रंटमैटर (name, description) और निर्देश
    examples/           # वैकल्पिक: इनपुट और अपेक्षित आउटपुट के उदाहरण
scripts/
  validate_skills.py    # हर स्किल की जाँच करती है और हर पुल रिक्वेस्ट पर CI में चलती है
  package_skill.py      # Claude ऐप में अपलोड करने के लिए एक स्किल की ZIP फ़ाइल बनाती है
tests/                  # स्क्रिप्ट के परीक्षण
```

## लाइसेंस

इस प्रोजेक्ट का लाइसेंस [MIT](../LICENSE) है। आपके योगदान की स्किल्स भी इसी लाइसेंस के तहत जारी की जाती हैं।

यह समुदाय का प्रोजेक्ट है। Anthropic से इसकी कोई संबद्धता नहीं है और इसे Anthropic का आधिकारिक समर्थन प्राप्त नहीं है।
