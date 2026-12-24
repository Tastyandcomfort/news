// api/news.js — Verified Multi-Source RSS Blend with All 28 States + 8 UTs & Strict State / India / World Separation
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
  'Accept-Language': 'en-IN,en;q=0.9'
};

const HTML_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-IN,en;q=0.9'
};

/* ---------- Strict Regional & All-India State Classifiers ---------- */
const TELANGANA_REGEX = /\b(telangana|hyderabad|hyd|secunderabad|cyberabad|rachakonda|warangal|hanamkonda|kazipet|karimnagar|nizamabad|bodhan|armoor|khammam|madhira|sathupalli|nalgonda|miryalaguda|devarakonda|nagarjuna sagar|mahabubnagar|mahaboobnagar|jadcherla|adilabad|boath|sangareddy|zaheerabad|patancheru|siddipet|gajwel|husnabad|medak|narsapur|medchal|malkajgiri|rangareddy|ranga reddy|shamshabad|ibrahimpatnam|shadnagar|vikarabad|tandur|pargi|kothagudem|bhadradri|bhadrachalam|palvoncha|manuguru|yellandu|kamareddy|banswada|jagtial|korutla|mancherial|bellampalli|chennur|nirmal|bhainsa|basara|suryapet|kodad|huzurnagar|ramagundam|godavarikhani|peddapalli|manthani|yadadri|bhongir|bhuvanagiri|aler|choutuppal|pochampally|wanaparthy|gadwal|jogulamba|alampur|nagarkurnool|achampet|kalwakurthy|narayanpet|mulugu|medaram|jayashankar|bhupalpally|sircilla|vemulawada|asifabad|komaram bheem|kagaznagar|mahabubabad|dornakal|jangaon|station ghanpur|nallamala|amrabad|kaleshwaram|medigadda|annaram|sundilla|singur|manjeera|osman sagar|himayat sagar|hussain sagar|musi|palamuru|ghmc|hmwssb|tgspdcl|tgnpdcl|tgpsc|tspsc|tgsrtc|tsrtc|hydraa|hmda|singareni|sccl|osmania|kakatiya|jntuh|rgukt|tg eapcet|ts eapcet|eamcet|rythu bharosa|rythu bandhu|indiramma|gruha jyothi|bhu bharati|dharani|meeseva|prajavani|bathukamma|bonalu|sammakka|sarakka|yadagirigutta|komuravelli|rgia|revanth reddy|bhatti vikramarka|sridhar babu|ponguleti|uttam kumar|komatireddy|seethakka|ponnam prabhakar|tummala|ktr|kcr|harish rao|bandi sanjay|kishan reddy|etela|owaisi|brs)\b/i;

const INDIA_REGEX = /\b(india|indian|indians|bharat|new delhi|delhi|mumbai|bengaluru|bangalore|chennai|kolkata|ahmedabad|pune|surat|jaipur|lucknow|patna|bhopal|indore|nagpur|kochi|thiruvananthapuram|visakhapatnam|vizag|vijayawada|amaravati|tirupati|guwahati|bhubaneswar|chandigarh|srinagar|jammu|kashmir|ladakh|andhra pradesh|arunachal pradesh|assam|bihar|chhattisgarh|goa|gujarat|haryana|himachal pradesh|jharkhand|karnataka|kerala|madhya pradesh|maharashtra|manipur|meghalaya|mizoram|nagaland|odisha|punjab|rajasthan|sikkim|tamil nadu|tripura|uttar pradesh|uttarakhand|west bengal|narendra modi|pm modi|rahul gandhi|amit shah|rajnath singh|jaishankar|nirmala sitharaman|rupee|rbi|sebi|bcci|isro|drdo|lok sabha|rajya sabha|supreme court of india|eci|pib|nia|cbi|ed summons|sensex|nifty)\b/i;

const STATE_CONFIGS = {
  'telangana': {
    name: 'Telangana',
    regex: TELANGANA_REGEX,
    feeds: [
      { url: 'https://www.thehindu.com/news/national/telangana/feeder/default.rss', name: 'The Hindu', strict: false },
      { url: 'https://www.deccanchronicle.com/rss_feed/', name: 'Deccan Chronicle', strict: true },
      { url: 'https://www.thehindu.com/news/cities/Hyderabad/feeder/default.rss', name: 'The Hindu', strict: false },
      { url: 'https://indianexpress.com/section/cities/hyderabad/feed/', name: 'Indian Express', strict: false },
      { url: 'https://www.siasat.com/feed/', name: 'Siasat Daily', strict: true },
      { url: 'https://telanganatribune.com/feed', name: 'Telangana Tribune', strict: true },
      { url: 'https://telanganatoday.com/feed', name: 'Telangana Today', strict: true },
      { url: 'https://timesofindia.indiatimes.com/rssfeeds/-2128816011.cms', name: 'Times of India', strict: false }
    ]
  },
  'andhra pradesh': {
    name: 'Andhra Pradesh',
    regex: /\b(andhra pradesh|andhra|amaravati|visakhapatnam|vizag|vijayawada|tirupati|guntur|kurnool|nellore|rajahmundry|rajamahendravaram|kakinada|anantapur|kadapa|ysr kadapa|ongole|eluru|vizianagaram|srikakulam|chittoor|prakasam|east godavari|west godavari|krishna district|bapatla|palnadu|nandyal|anakapalli|parvathipuram|konaseema|polavaram|ttd|tirumala|chandrababu naidu|nara lokesh|pawan kalyan|jagan mohan|ysrcp|tdp|jana sena|apsrtc|apspdcl|apepdcl|appsc)\b/i,
    feeds: [
      { url: 'https://www.thehindu.com/news/national/andhra-pradesh/feeder/default.rss', name: 'The Hindu', strict: false },
      { url: 'https://www.thehindu.com/news/cities/Vijayawada/feeder/default.rss', name: 'The Hindu', strict: false },
      { url: 'https://www.thehindu.com/news/cities/Visakhapatnam/feeder/default.rss', name: 'The Hindu', strict: false },
      { url: 'https://www.deccanchronicle.com/rss_feed/', name: 'Deccan Chronicle', strict: true }
    ],
    gnewsQuery: '"Andhra Pradesh" OR Vijayawada OR Visakhapatnam OR Amaravati OR Tirupati'
  },
  'karnataka': {
    name: 'Karnataka',
    regex: /\b(karnataka|bengaluru|bangalore|mysuru|mysore|mangaluru|mangalore|hubballi|hubli|dharwad|belagavi|belgaum|kalaburagi|gulbarga|shivamogga|shimoga|tumakuru|tumkur|ballari|bellary|udupi|bidar|raichur|hassan|mandya|kodagu|coorg|davanagere|vijayapura|chitradurga|chikmagalur|kolar|bbmp|bmrc|namma metro|ksrtc|bescom|kpsc|siddaramaiah|dk shivakumar)\b/i,
    feeds: [
      { url: 'https://www.thehindu.com/news/national/karnataka/feeder/default.rss', name: 'The Hindu', strict: false },
      { url: 'https://www.thehindu.com/news/cities/bangalore/feeder/default.rss', name: 'The Hindu', strict: false },
      { url: 'https://indianexpress.com/section/cities/bangalore/feed/', name: 'Indian Express', strict: false },
      { url: 'https://www.deccanherald.com/rss/state.rss', name: 'Deccan Herald', strict: true }
    ],
    gnewsQuery: 'Karnataka OR Bengaluru OR Mysuru OR Mangaluru'
  },
  'tamil nadu': {
    name: 'Tamil Nadu',
    regex: /\b(tamil nadu|tamilnadu|chennai|coimbatore|madurai|tiruchirappalli|trichy|salem|tirunelveli|vellore|erode|thoothukudi|tuticorin|thanjavur|dindigul|kanchipuram|cuddalore|karur|namakkal|hosur|ooty|nilgiris|rameswaram|kanyakumari|mk stalin|udhayanidhi|dmk|aiadmk|tnpsc|tangedco|cmrl|chennai metro)\b/i,
    feeds: [
      { url: 'https://www.thehindu.com/news/national/tamil-nadu/feeder/default.rss', name: 'The Hindu', strict: false },
      { url: 'https://www.thehindu.com/news/cities/chennai/feeder/default.rss', name: 'The Hindu', strict: false },
      { url: 'https://indianexpress.com/section/cities/chennai/feed/', name: 'Indian Express', strict: false }
    ],
    gnewsQuery: '"Tamil Nadu" OR Chennai OR Coimbatore OR Madurai'
  },
  'kerala': {
    name: 'Kerala',
    regex: /\b(kerala|thiruvananthapuram|trivandrum|kochi|cochin|kozhikode|calicut|thrissur|kollam|kannur|alappuzha|alleppey|palakkad|kottayam|malappuram|wayanad|idukki|pathanamthitta|kasaragod|ernakulam|pinarayi vijayan|ldf|udf|ksrtc kerala|kochi metro|kseb)\b/i,
    feeds: [
      { url: 'https://www.thehindu.com/news/national/kerala/feeder/default.rss', name: 'The Hindu', strict: false },
      { url: 'https://www.thehindu.com/news/cities/kochi/feeder/default.rss', name: 'The Hindu', strict: false }
    ],
    gnewsQuery: 'Kerala OR Kochi OR Thiruvananthapuram OR Kozhikode'
  },
  'maharashtra': {
    name: 'Maharashtra',
    regex: /\b(maharashtra|mumbai|pune|nagpur|thane|nashik|aurangabad|chhatrapati sambhajinagar|solapur|kolhapur|navi mumbai|kalyan|dombivli|vasai|virar|amravati|akola|jalgaon|latur|sangli|satara|ratnagiri|raigad|bmc|mmrda|best bus|devendra fadnavis|eknath shinde|ajit pawar|uddhav|mahayuti|mva)\b/i,
    feeds: [
      { url: 'https://indianexpress.com/section/cities/mumbai/feed/', name: 'Indian Express', strict: false },
      { url: 'https://indianexpress.com/section/cities/pune/feed/', name: 'Indian Express', strict: false },
      { url: 'https://www.thehindu.com/news/cities/mumbai/feeder/default.rss', name: 'The Hindu', strict: false }
    ],
    gnewsQuery: 'Maharashtra OR Mumbai OR Pune OR Nagpur'
  },
  'delhi': {
    name: 'Delhi',
    regex: /\b(delhi govt|delhi government|delhi police|delhi assembly|delhi high court|delhi metro|dmrc|dtc bus|ndmc|mcd delhi|dda delhi|arvind kejriwal|rekha gupta|atishi|old delhi|south delhi|north delhi|east delhi|west delhi|rohini|dwarka|saket|connaught place|karol bagh|chandni chowk|delhi aqi|delhi air|delhi weather|in delhi|of delhi|delhi)\b/i,
    feeds: [
      { url: 'https://indianexpress.com/section/cities/delhi/feed/', name: 'Indian Express', strict: true },
      { url: 'https://www.thehindu.com/news/cities/Delhi/feeder/default.rss', name: 'The Hindu', strict: true }
    ],
    gnewsQuery: '"Delhi govt" OR "Delhi Police" OR "Delhi Metro" OR "Delhi High Court"'
  },
  'uttar pradesh': {
    name: 'Uttar Pradesh',
    regex: /\b(uttar pradesh|lucknow|kanpur|varanasi|kashi|agra|noida|greater noida|ghaziabad|prayagraj|allahabad|meerut|gorakhpur|ayodhya|bareilly|aligarh|moradabad|jhansi|mathura|vrindavan|saharanpur|muzaffarnagar|yogi adityanath|akhilesh yadav|up police|uppcl|uppsc)\b/i,
    feeds: [
      { url: 'https://indianexpress.com/section/cities/lucknow/feed/', name: 'Indian Express', strict: false }
    ],
    gnewsQuery: '"Uttar Pradesh" OR Lucknow OR Noida OR Varanasi OR Kanpur'
  },
  'west bengal': {
    name: 'West Bengal',
    regex: /\b(west bengal|bengal|kolkata|calcutta|howrah|darjeeling|siliguri|asansol|durgapur|bardhaman|malda|murshidabad|nadia|hooghly|haldia|kharagpur|mamata banerjee|tmc|nabanna|kolkata police|wbcs|wbjee)\b/i,
    feeds: [
      { url: 'https://indianexpress.com/section/cities/kolkata/feed/', name: 'Indian Express', strict: false },
      { url: 'https://www.thehindu.com/news/cities/kolkata/feeder/default.rss', name: 'The Hindu', strict: false }
    ],
    gnewsQuery: '"West Bengal" OR Kolkata OR Siliguri OR Howrah'
  },
  'gujarat': {
    name: 'Gujarat',
    regex: /\b(gujarat|ahmedabad|surat|vadodara|baroda|rajkot|gandhinagar|bhavnagar|jamnagar|junagadh|kutch|bhuj|anand|mehsana|bharuch|vapi|gift city|bhupendra patel|gujarat police|gpsc|gsrtc)\b/i,
    feeds: [
      { url: 'https://indianexpress.com/section/cities/ahmedabad/feed/', name: 'Indian Express', strict: false }
    ],
    gnewsQuery: 'Gujarat OR Ahmedabad OR Surat OR Vadodara OR Rajkot'
  },
  'rajasthan': {
    name: 'Rajasthan',
    regex: /\b(rajasthan|jaipur|jodhpur|udaipur|kota|ajmer|bikaner|alwar|bharatpur|sikar|pali|bhilwara|barmer|jaisalmer|mount abu|bhajan lal sharma|ashok gehlot|rpsc|rajasthan police)\b/i,
    feeds: [
      { url: 'https://indianexpress.com/section/cities/jaipur/feed/', name: 'Indian Express', strict: false }
    ],
    gnewsQuery: 'Rajasthan OR Jaipur OR Jodhpur OR Udaipur OR Kota'
  },
  'bihar': {
    name: 'Bihar',
    regex: /\b(bihar|patna|gaya|muzaffarpur|bhagalpur|darbhanga|purnia|begusarai|katihar|munger|chapra|vaishali|nalanda|nitish kumar|tejashwi|jdu|rjd|bpsc|bihar police)\b/i,
    feeds: [
      { url: 'https://indianexpress.com/section/cities/patna/feed/', name: 'Indian Express', strict: false }
    ],
    gnewsQuery: 'Bihar OR Patna OR Gaya OR Muzaffarpur'
  },
  'madhya pradesh': {
    name: 'Madhya Pradesh',
    regex: /\b(madhya pradesh|bhopal|indore|gwalior|jabalpur|ujjain|rewa|sagar|satna|ratlam|dewas|chhindwara|mohan yadav|mppsc|mp police)\b/i,
    gnewsQuery: '"Madhya Pradesh" OR Bhopal OR Indore OR Jabalpur OR Ujjain'
  },
  'punjab': {
    name: 'Punjab',
    regex: /\b(punjab|ludhiana|amritsar|jalandhar|patiala|bathinda|mohali|hoshiarpur|pathankot|moga|ferozepur|bhagwant mann|punjab police|sgpc|ppsc)\b/i,
    feeds: [
      { url: 'https://indianexpress.com/section/cities/ludhiana/feed/', name: 'Indian Express', strict: false }
    ],
    gnewsQuery: 'Punjab OR Ludhiana OR Amritsar OR Jalandhar OR Mohali'
  },
  'haryana': {
    name: 'Haryana',
    regex: /\b(haryana|gurugram|gurgaon|faridabad|panipat|ambala|rohtak|hisar|karnal|sonipat|panchkula|yamunanagar|kurukshetra|nayab singh saini|haryana police|hssc)\b/i,
    gnewsQuery: 'Haryana OR Gurugram OR Faridabad OR Panchkula OR Rohtak'
  },
  'odisha': {
    name: 'Odisha',
    regex: /\b(odisha|orissa|bhubaneswar|cuttack|rourkela|puri|sambalpur|berhampur|balasore|koraput|rayagada|mohan charan majhi|naveen patnaik|bjd|odisha police|opsc)\b/i,
    gnewsQuery: 'Odisha OR Bhubaneswar OR Cuttack OR Puri'
  },
  'assam': {
    name: 'Assam',
    regex: /\b(assam|guwahati|dispur|dibrugarh|silchar|jorhat|tezpur|tinsukia|nagaon|kaziranga|himanta biswa sarma|assam police|apsc)\b/i,
    gnewsQuery: 'Assam OR Guwahati OR Dispur OR Dibrugarh'
  },
  'jharkhand': {
    name: 'Jharkhand',
    regex: /\b(jharkhand|ranchi|jamshedpur|dhanbad|bokaro|deoghar|hazaribagh|giridih|dumka|hemant soren|jmm|jharkhand police|jpsc)\b/i,
    gnewsQuery: 'Jharkhand OR Ranchi OR Jamshedpur OR Dhanbad'
  },
  'chhattisgarh': {
    name: 'Chhattisgarh',
    regex: /\b(chhattisgarh|raipur|bilaspur|bhilai|durg|korba|raigarh|jagdalpur|bastar|vishnu deo sai|cgpsc|chhattisgarh police)\b/i,
    gnewsQuery: 'Chhattisgarh OR Raipur OR Bilaspur OR Bastar'
  },
  'uttarakhand': {
    name: 'Uttarakhand',
    regex: /\b(uttarakhand|dehradun|haridwar|rishikesh|nainital|haldwani|roorkee|kedarnath|badrinath|char dham|pushkar singh dhami|ukpsc)\b/i,
    gnewsQuery: 'Uttarakhand OR Dehradun OR Haridwar OR Nainital'
  },
  'himachal pradesh': {
    name: 'Himachal Pradesh',
    regex: /\b(himachal pradesh|himachal|shimla|manali|dharamshala|kullu|mandi|solan|hamirpur|kangra|sukhvinder singh sukhu|hppsc)\b/i,
    gnewsQuery: '"Himachal Pradesh" OR Shimla OR Manali OR Dharamshala'
  },
  'goa': {
    name: 'Goa',
    regex: /\b(goa|panaji|panjim|margao|vasco da gama|mapusa|ponda|calangute|pramod sawant|goa police|gpsc goa)\b/i,
    gnewsQuery: 'Goa OR Panaji OR Margao'
  },
  'jammu & kashmir': {
    name: 'Jammu & Kashmir',
    regex: /\b(jammu and kashmir|jammu & kashmir|jammu|srinagar|kashmir|anantnag|baramulla|pulwama|kupwara|udhampur|katra|vaishno devi|omar abdullah|jk police|jkpsc)\b/i,
    gnewsQuery: '"Jammu and Kashmir" OR Srinagar OR Jammu OR Kashmir'
  },
  'chandigarh': {
    name: 'Chandigarh',
    regex: /\b(chandigarh|chandigarh police|pgimer|sector 17 chandigarh|ut chandigarh)\b/i,
    feeds: [
      { url: 'https://indianexpress.com/section/cities/chandigarh/feed/', name: 'Indian Express', strict: true }
    ],
    gnewsQuery: 'Chandigarh'
  },
  'puducherry': {
    name: 'Puducherry',
    regex: /\b(puducherry|pondicherry|karaikal|mahe|yanam|n rangasamy)\b/i,
    gnewsQuery: 'Puducherry OR Pondicherry'
  },
  'tripura': {
    name: 'Tripura',
    regex: /\b(tripura|agartala|udaipur tripura|manik saha)\b/i,
    gnewsQuery: 'Tripura OR Agartala'
  },
  'manipur': {
    name: 'Manipur',
    regex: /\b(manipur|imphal|churachandpur|bishnupur manipur|ukhrul|thoubal)\b/i,
    gnewsQuery: 'Manipur OR Imphal'
  },
  'meghalaya': {
    name: 'Meghalaya',
    regex: /\b(meghalaya|shillong|tura|jowai|conrad sangma)\b/i,
    gnewsQuery: 'Meghalaya OR Shillong'
  },
  'nagaland': {
    name: 'Nagaland',
    regex: /\b(nagaland|kohima|dimapur|mokokchung|neiphiu rio)\b/i,
    gnewsQuery: 'Nagaland OR Kohima OR Dimapur'
  },
  'arunachal pradesh': {
    name: 'Arunachal Pradesh',
    regex: /\b(arunachal pradesh|arunachal|itanagar|tawang|pasighat|pema khandu)\b/i,
    gnewsQuery: '"Arunachal Pradesh" OR Itanagar OR Tawang'
  },
  'mizoram': {
    name: 'Mizoram',
    regex: /\b(mizoram|aizawl|lunglei|champhai|lalduhoma)\b/i,
    gnewsQuery: 'Mizoram OR Aizawl'
  },
  'sikkim': {
    name: 'Sikkim',
    regex: /\b(sikkim|gangtok|namchi|pelling|prem singh tamang)\b/i,
    gnewsQuery: 'Sikkim OR Gangtok'
  },
  'ladakh': {
    name: 'Ladakh',
    regex: /\b(ladakh|leh|kargil|pangong|siachen)\b/i,
    gnewsQuery: 'Ladakh OR Leh OR Kargil'
  },
  'andaman & nicobar islands': {
    name: 'Andaman & Nicobar Islands',
    regex: /\b(andaman|nicobar|port blair|sri vijaya puram|swaraj dweep|havelock)\b/i,
    gnewsQuery: '"Andaman and Nicobar" OR "Port Blair"'
  },
  'lakshadweep': {
    name: 'Lakshadweep',
    regex: /\b(lakshadweep|kavaratti|agatti|minicoy|bangaram)\b/i,
    gnewsQuery: 'Lakshadweep OR Kavaratti'
  },
  'dadra & nagar haveli and daman & diu': {
    name: 'Dadra & Nagar Haveli and Daman & Diu',
    regex: /\b(dadra|nagar haveli|silvassa|daman|diu)\b/i,
    gnewsQuery: 'Silvassa OR Daman OR Diu OR "Dadra and Nagar Haveli"'
  }
};

function resolveStateConfig(rawState) {
  const key = String(rawState || 'telangana').trim().toLowerCase()
    .replace(/\s+and\s+/g, ' & ')
    .replace(/\s+/g, ' ');
  if (STATE_CONFIGS[key]) return STATE_CONFIGS[key];
  const altKey = Object.keys(STATE_CONFIGS).find(
    (k) => k.replace(/&/g, 'and') === key.replace(/&/g, 'and')
  );
  return STATE_CONFIGS[altKey] || STATE_CONFIGS.telangana;
}

function stripWireDateline(text) {
  return String(text || '').replace(
    /^(?:new delhi|delhi|mumbai|bengaluru|bangalore|chennai|kolkata|hyderabad|lucknow|patna|jaipur|bhopal|chandigarh|guwahati|bhubaneswar|thiruvananthapuram|ahmedabad|pune|srinagar)\s*[:\-–—]\s*/i,
    ''
  );
}

function isStateItem(item, stateConfig) {
  const descClean = stripWireDateline(item.description || '');
  const hay = `${item.title || ''} ${descClean} ${item.categories || ''}`;
  return stateConfig.regex.test(hay);
}

function isTelanganaItem(item) {
  const hay = `${item.title || ''} ${item.description || ''} ${item.link || ''} ${item.categories || ''}`;
  return TELANGANA_REGEX.test(hay);
}

function isIndiaItem(item) {
  if (isTelanganaItem(item)) return true;
  const hay = `${item.title || ''} ${item.description || ''} ${item.link || ''} ${item.categories || ''}`
    .replace(/\b(indian\s+ocean|indiana|indianapolis)\b/gi, ' ');
  return INDIA_REGEX.test(hay);
}

function filterItemsByScope(items, scopeName, stateConfig = null) {
  if (scopeName === 'local' || scopeName === 'telangana') {
    const cfg = stateConfig || STATE_CONFIGS.telangana;
    return items.filter((item) => isStateItem(item, cfg));
  }
  if (scopeName === 'national' || scopeName === 'india') {
    return items.filter(item => !isTelanganaItem(item));
  }
  if (scopeName === 'world') {
    return items.filter(item => !isTelanganaItem(item) && !isIndiaItem(item));
  }
  return items;
}

function decodeEntities(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;|&rsquo;|&lsquo;/gi, "'")
    .replace(/&ldquo;|&rdquo;/gi, '"')
    .replace(/&mdash;|&ndash;/gi, '-')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function stripTags(html) {
  return decodeEntities(String(html || '').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function cleanPublisherBoilerplate(text, title = '') {
  let s = String(text || '')
    .replace(/\s*(?:Read more|Continue reading|Read the full story|Click here to read)\s*(?:\.{3}|…|»|->)?\s*$/i, '')
    .replace(/\s*\[\+\d+\s+chars\]\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (title && s.toLowerCase().startsWith(title.toLowerCase())) {
    const rest = s.slice(title.length).replace(/^[\s:\-–—|]+/, '').trim();
    if (rest.split(/\s+/).length >= 12) s = rest;
  }
  return s;
}

function formatTo60Words(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const words = clean.split(' ');
  if (words.length <= 60) return clean;
  const slice = words.slice(0, 60);
  for (let i = slice.length - 1; i >= 45; i--) {
    if (/[.!?]["'”’)]?$/.test(slice[i])) {
      return slice.slice(0, i + 1).join(' ');
    }
  }
  return slice.join(' ').replace(/[,;:\-–—]+$/, '') + '...';
}

function extractBodyParagraphs(htmlText, title = '', seedText = '') {
  const cleanedHtml = String(htmlText || '')
    .replace(/<(script|style|noscript|header|nav|footer|aside|form|svg)[\s\S]*?<\/\1>/gi, ' ');

  const articleMatch = cleanedHtml.match(/<article[\s>][\s\S]*?<\/article>/i)?.[0]
    || cleanedHtml.match(/<main[\s>][\s\S]*?<\/main>/i)?.[0]
    || cleanedHtml;

  const pMatches = articleMatch.match(/<p[^>]*>[\s\S]*?<\/p>/gi) || [];
  const parts = [];
  let totalWords = 0;

  const seedClean = cleanPublisherBoilerplate(seedText, title);
  const seedNorm = seedClean.toLowerCase().slice(0, 45);
  if (seedClean && seedClean.split(/\s+/).length >= 10) {
    parts.push(seedClean);
    totalWords += seedClean.split(/\s+/).length;
  }

  for (const pTag of pMatches) {
    if (totalWords >= 68) break;
    const pText = cleanPublisherBoilerplate(stripTags(pTag), title);
    const wCount = pText.split(/\s+/).filter(Boolean).length;
    if (wCount < 8) continue;
    if (/(?:cookie|privacy policy|subscribe|sign up|newsletter|all rights reserved|copyright|advertisement|follow us|download the app|also read|read also|terms of use|enable javascript|published by|updated:|ist\b)/i.test(pText)) {
      continue;
    }
    const pNorm = pText.toLowerCase().slice(0, 45);
    if (seedNorm && (pNorm === seedNorm || seedClean.toLowerCase().includes(pNorm))) continue;
    if (parts.some(prev => prev.toLowerCase().includes(pNorm))) continue;

    parts.push(pText);
    totalWords += wCount;
  }

  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function extractImageFromItem(block, rawDesc, rawEncoded) {
  const mediaUrl =
    block.match(/<media:content[^>]+url=["']([^"']+)["'][^>]*>/i)?.[1] ||
    block.match(/<media:thumbnail[^>]+url=["']([^"']+)["'][^>]*>/i)?.[1] ||
    block.match(/<enclosure[^>]+url=["']([^"']+)["'][^>]*type=["']image\/[^"']+["']/i)?.[1] ||
    block.match(/<enclosure[^>]+type=["']image\/[^"']+["'][^>]*url=["']([^"']+)["']/i)?.[1] ||
    block.match(/<enclosure[^>]+url=["']([^"']+\.(?:jpg|jpeg|png|webp|avif)(?:\?[^"']*)?)["']/i)?.[1] ||
    rawDesc.match(/<img[^>]+(?:src|data-src)=["']([^"']+)["']/i)?.[1] ||
    rawEncoded.match(/<img[^>]+(?:src|data-src)=["']([^"']+)["']/i)?.[1] ||
    '';

  let clean = decodeEntities(mediaUrl).trim();
  if (!clean) return '';
  if (clean.startsWith('//')) clean = 'https:' + clean;
  if (!/^https?:\/\//i.test(clean)) return '';
  if (/1x1|pixel|spacer|blank\.gif|logo-small|feedburner|doubleclick|scorecardresearch/i.test(clean)) return '';
  return clean.replace(/^http:\/\//i, 'https://');
}

function parsePubTimestamp(pubDate) {
  if (!pubDate) return 0;
  const normalized = String(pubDate).replace(/\bIST\b/gi, '+0530').trim();
  const ts = Date.parse(normalized);
  return isNaN(ts) ? 0 : ts;
}

function parseFeedItems(xmlText, publisherTag, categoryTag = '', maxItems = 35) {
  if (!xmlText || xmlText.includes("We're sorry") || !/<(?:item|entry)[\s>]/i.test(xmlText)) return [];
  const rssMatches = xmlText.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  const atomMatches = rssMatches.length ? [] : (xmlText.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || []);
  const matches = rssMatches.length ? rssMatches : atomMatches;
  const out = [];

  for (const block of matches.slice(0, maxItems)) {
    const getRaw = (tag) => {
      const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
      return m ? m[1] : '';
    };
    const itemSource = stripTags(getRaw('source'));
    let title = stripTags(getRaw('title'));
    if (itemSource && title.endsWith(` - ${itemSource}`)) {
      title = title.slice(0, -(` - ${itemSource}`).length).trim();
    }

    let link = decodeEntities(getRaw('link')).replace(/<[^>]+>/g, '').trim();
    if (!link) {
      const hrefAttr =
        block.match(/<link[^>]+rel=["']alternate["'][^>]+href=["']([^"']+)["']/i) ||
        block.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["']alternate["']/i) ||
        block.match(/<link[^>]+href=["']([^"']+)["']/i);
      if (hrefAttr) link = decodeEntities(hrefAttr[1]).trim();
    }
    const pubDate = stripTags(getRaw('pubDate') || getRaw('published') || getRaw('updated') || getRaw('dc:date'));
    const rawDesc = decodeEntities(getRaw('description') || getRaw('summary'))
      .replace(/<font[^>]*>[\s\S]*?<\/font>/gi, ' ');
    const rawEncoded = decodeEntities(getRaw('content:encoded') || getRaw('content'));
    const cleanDesc = cleanPublisherBoilerplate(stripTags(rawEncoded || rawDesc), title);
    const image = extractImageFromItem(block, rawDesc, rawEncoded);
    const categories = (block.match(/<category[^>]*>[\s\S]*?<\/category>/gi) || [])
      .map(c => stripTags(c))
      .join(' ');

    if (!title || !link || !/^https?:\/\//i.test(link)) continue;
    const ts = parsePubTimestamp(pubDate);

    out.push({
      title,
      link,
      pubDate: pubDate || new Date().toUTCString(),
      ts,
      description: cleanDesc,
      image,
      categories,
      publisher: itemSource || publisherTag,
      category: categoryTag || 'news'
    });
  }
  return out;
}

async function fetchRssWithTimeout(url, timeoutMs = 5500) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), timeoutMs);
  try {
    const r = await fetch(url, { headers: HEADERS, redirect: 'follow', signal: c.signal });
    if (!r.ok) return '';
    return await r.text();
  } catch {
    return '';
  } finally {
    clearTimeout(t);
  }
}

async function enrichArticleMeta(item, timeoutMs = 2600) {
  if (!item?.link || item.link.includes('news.google.com')) return item;
  const wordCount = (item.description || '').split(/\s+/).filter(Boolean).length;
  if (item.image && wordCount >= 45) return item;

  const c = new AbortController();
  const t = setTimeout(() => c.abort(), timeoutMs);
  try {
    const r = await fetch(item.link, { headers: HTML_HEADERS, redirect: 'follow', signal: c.signal });
    if (!r.ok) return item;
    const text = (await r.text()).slice(0, 140000);

    if (!item.image) {
      const ogImg =
        text.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
        text.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i)?.[1] ||
        text.match(/<meta[^>]+name=["']twitter:image(?::src)?["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
        '';
      const cleanImg = decodeEntities(ogImg).trim();
      if (/^https?:\/\//i.test(cleanImg) && !/1x1|pixel|logo-small/i.test(cleanImg)) {
        item.image = cleanImg.replace(/^http:\/\//i, 'https://');
      }
    }

    if (wordCount < 45) {
      const ogDesc =
        text.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
        text.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:description["']/i)?.[1] ||
        text.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
        '';
      const metaSeed = cleanPublisherBoilerplate(stripTags(ogDesc), item.title);
      const bestSeed = metaSeed.split(/\s+/).length > wordCount ? metaSeed : item.description;

      if (bestSeed.split(/\s+/).filter(Boolean).length >= 48) {
        item.description = bestSeed;
      } else {
        const bodyCombined = extractBodyParagraphs(text, item.title, bestSeed);
        if (bodyCombined.split(/\s+/).filter(Boolean).length > wordCount) {
          item.description = bodyCombined;
        } else if (metaSeed.split(/\s+/).filter(Boolean).length > wordCount) {
          item.description = metaSeed;
        }
      }
    }
  } catch {
  } finally {
    clearTimeout(t);
  }
  return item;
}

function mergeAndSortFeeds(results, limit = 45) {
  const seenTitles = new Set();
  const seenLinks = new Set();
  const merged = [];
  const maxLen = Math.max(...results.map((arr) => arr.length), 0);

  for (let i = 0; i < maxLen; i++) {
    for (const arr of results) {
      const item = arr[i];
      if (!item) continue;
      const normTitle = item.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 75);
      if (seenLinks.has(item.link) || (normTitle && seenTitles.has(normTitle))) continue;
      seenLinks.add(item.link);
      if (normTitle) seenTitles.add(normTitle);
      merged.push(item);
    }
  }

  merged.sort((a, b) => (b.ts || 0) - (a.ts || 0));
  return merged.slice(0, limit);
}

const QUICK_CATEGORY_FEEDS = {
  telangana: STATE_CONFIGS.telangana.feeds.map(f => ({ ...f, cat: 'Telangana' })),
  india: [
    { url: 'https://indianexpress.com/section/india/feed/', name: 'Indian Express', cat: 'India' },
    { url: 'https://www.thehindu.com/news/national/feeder/default.rss', name: 'The Hindu', cat: 'India' },
    { url: 'https://feeds.feedburner.com/ndtvnews-india-news', name: 'NDTV', cat: 'India' },
    { url: 'https://www.deccanherald.com/rss/india.rss', name: 'Deccan Herald', cat: 'India' },
    { url: 'https://www.theguardian.com/world/india/rss', name: 'The Guardian', cat: 'India' },
    { url: 'https://feeds.bbci.co.uk/news/world/asia/india/rss.xml', name: 'BBC News', cat: 'India' },
    { url: 'https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml', name: 'Hindustan Times', cat: 'India' },
    { url: 'https://timesofindia.indiatimes.com/rssfeeds/-2128936835.cms', name: 'Times of India', cat: 'India' }
  ],
  world: [
    { url: 'https://rss.dw.com/xml/rss-en-world', name: 'DW News', cat: 'World' },
    { url: 'https://feeds.npr.org/1004/rss.xml', name: 'NPR World', cat: 'World' },
    { url: 'https://feeds.bbci.co.uk/news/world/rss.xml', name: 'BBC News', cat: 'World' },
    { url: 'https://www.aljazeera.com/xml/rss/all.xml', name: 'Al Jazeera', cat: 'World' },
    { url: 'https://www.france24.com/en/rss', name: 'France24', cat: 'World' },
    { url: 'https://feeds.skynews.com/feeds/rss/world.xml', name: 'Sky News', cat: 'World' }
  ],
  business: [
    { url: 'https://www.livemint.com/rss/money', name: 'LiveMint', cat: 'Business' },
    { url: 'https://www.livemint.com/rss/markets', name: 'LiveMint', cat: 'Business' },
    { url: 'https://economictimes.indiatimes.com/rssfeedstopstories.cms', name: 'Economic Times', cat: 'Business' },
    { url: 'https://www.moneycontrol.com/rss/business.xml', name: 'Moneycontrol', cat: 'Business' },
    { url: 'https://feeds.bbci.co.uk/news/business/rss.xml', name: 'BBC Business', cat: 'Business' },
    { url: 'https://www.cnbc.com/id/100003114/device/rss/rss.html', name: 'CNBC', cat: 'Business' }
  ],
  tech: [
    { url: 'https://indianexpress.com/section/technology/feed/', name: 'Indian Express', cat: 'Tech & AI' },
    { url: 'https://techcrunch.com/feed/', name: 'TechCrunch', cat: 'Tech & AI' },
    { url: 'https://www.theverge.com/rss/index.xml', name: 'The Verge', cat: 'Tech & AI' },
    { url: 'https://www.livemint.com/rss/technology', name: 'LiveMint', cat: 'Tech & AI' },
    { url: 'https://feeds.bbci.co.uk/news/technology/rss.xml', name: 'BBC Tech', cat: 'Tech & AI' },
    { url: 'https://feeds.feedburner.com/gadgets360-latest', name: 'Gadgets 360', cat: 'Tech & AI' }
  ],
  sports: [
    { url: 'https://www.espncricinfo.com/rss/content/story/feeds/0.xml', name: 'ESPNcricinfo', cat: 'Sports' },
    { url: 'https://indianexpress.com/section/sports/feed/', name: 'Indian Express', cat: 'Sports' },
    { url: 'https://feeds.bbci.co.uk/sport/rss.xml', name: 'BBC Sport', cat: 'Sports' },
    { url: 'https://www.thehindu.com/sport/feeder/default.rss', name: 'The Hindu', cat: 'Sports' },
    { url: 'https://sports.ndtv.com/rss/all', name: 'NDTV Sports', cat: 'Sports' }
  ],
  entertainment: [
    { url: 'https://indianexpress.com/section/entertainment/feed/', name: 'Indian Express', cat: 'Entertainment' },
    { url: 'https://variety.com/feed/', name: 'Variety', cat: 'Entertainment' },
    { url: 'https://www.hollywoodreporter.com/feed/', name: 'Hollywood Reporter', cat: 'Entertainment' },
    { url: 'https://timesofindia.indiatimes.com/rssfeeds/1081479906.cms', name: 'Times of India', cat: 'Entertainment' },
    { url: 'https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml', name: 'BBC Arts', cat: 'Entertainment' }
  ],
  science: [
    { url: 'https://www.sciencedaily.com/rss/top/science.xml', name: 'ScienceDaily', cat: 'Science & Health' },
    { url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml', name: 'BBC Science', cat: 'Science & Health' },
    { url: 'https://feeds.bbci.co.uk/news/health/rss.xml', name: 'BBC Health', cat: 'Science & Health' },
    { url: 'https://www.thehindu.com/sci-tech/feeder/default.rss', name: 'The Hindu', cat: 'Science & Health' },
    { url: 'https://www.nasa.gov/rss/dyn/breaking_news.rss', name: 'NASA', cat: 'Science & Health' }
  ]
};

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');

  const scope = req.query.scope === 'india' ? 'national' : (req.query.scope || 'local');

  if (scope === 'quick') {
    res.setHeader('Cache-Control', 's-maxage=180, stale-while-revalidate=300');
    const category = String(req.query.category || 'all').toLowerCase();
    const page = Math.max(1, parseInt(req.query.page || '1', 10) || 1);
    const pageSize = Math.min(30, Math.max(10, parseInt(req.query.pageSize || '20', 10) || 20));

    let sources = [];
    if (category === 'all') {
      sources = [
        QUICK_CATEGORY_FEEDS.telangana[0], QUICK_CATEGORY_FEEDS.telangana[1], QUICK_CATEGORY_FEEDS.telangana[3],
        QUICK_CATEGORY_FEEDS.india[0], QUICK_CATEGORY_FEEDS.india[1], QUICK_CATEGORY_FEEDS.india[2],
        QUICK_CATEGORY_FEEDS.world[0], QUICK_CATEGORY_FEEDS.world[1], QUICK_CATEGORY_FEEDS.world[2], QUICK_CATEGORY_FEEDS.world[3],
        QUICK_CATEGORY_FEEDS.business[0], QUICK_CATEGORY_FEEDS.business[2], QUICK_CATEGORY_FEEDS.business[4],
        QUICK_CATEGORY_FEEDS.tech[0], QUICK_CATEGORY_FEEDS.tech[1], QUICK_CATEGORY_FEEDS.tech[4],
        QUICK_CATEGORY_FEEDS.sports[0], QUICK_CATEGORY_FEEDS.sports[1], QUICK_CATEGORY_FEEDS.sports[2],
        QUICK_CATEGORY_FEEDS.entertainment[0], QUICK_CATEGORY_FEEDS.entertainment[1],
        QUICK_CATEGORY_FEEDS.science[0], QUICK_CATEGORY_FEEDS.science[1]
      ];
    } else {
      sources = QUICK_CATEGORY_FEEDS[category] || QUICK_CATEGORY_FEEDS.india;
    }

    const perFeedLimit = category === 'all' ? 16 : 35;
    const results = await Promise.all(
      sources.map(async (s) => {
        const xml = await fetchRssWithTimeout(s.url, 5500);
        let parsed = parseFeedItems(xml, s.name, s.cat, perFeedLimit);
        if (category === 'telangana' || s.strict) parsed = filterItemsByScope(parsed, 'telangana');
        else if (category === 'india') parsed = filterItemsByScope(parsed, 'india');
        else if (category === 'world') parsed = filterItemsByScope(parsed, 'world');
        return parsed;
      })
    );

    const allMerged = mergeAndSortFeeds(results, 220);
    const start = (page - 1) * pageSize;
    const rawSlice = allMerged.slice(start, start + pageSize);

    let enrichBudget = 14;
    const enrichedSlice = await Promise.all(
      rawSlice.map(async (item) => {
        const wordCount = (item.description || '').split(/\s+/).filter(Boolean).length;
        if ((!item.image || wordCount < 45) && enrichBudget > 0) {
          enrichBudget--;
          await enrichArticleMeta(item, 2600);
        }
        return {
          title: item.title,
          link: item.link,
          pubDate: item.pubDate,
          ts: item.ts,
          summary: formatTo60Words(item.description || item.title),
          image: item.image || '',
          publisher: item.publisher,
          category: item.category
        };
      })
    );

    return res.status(200).json({
      ok: true,
      scope: 'quick',
      category,
      page,
      pageSize,
      totalAvailable: allMerged.length,
      hasMore: start + pageSize < allMerged.length,
      items: enrichedSlice
    });
  }

  // Standard Headlines XML RSS Feed (Supports ?scope=local&state=<StateName>)
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
  const feedGroups = {
    national: [
      { url: 'https://www.thehindu.com/news/national/feeder/default.rss', name: 'The Hindu' },
      { url: 'https://indianexpress.com/section/india/feed/', name: 'Indian Express' },
      { url: 'https://feeds.feedburner.com/ndtvnews-india-news', name: 'NDTV' },
      { url: 'https://www.deccanherald.com/rss/india.rss', name: 'Deccan Herald' },
      { url: 'https://www.theguardian.com/world/india/rss', name: 'The Guardian' },
      { url: 'https://feeds.bbci.co.uk/news/world/asia/india/rss.xml', name: 'BBC News' },
      { url: 'https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml', name: 'Hindustan Times' },
      { url: 'https://timesofindia.indiatimes.com/rssfeeds/-2128936835.cms', name: 'Times of India' }
    ],
    world: [
      { url: 'https://feeds.bbci.co.uk/news/world/rss.xml', name: 'BBC News' },
      { url: 'https://rss.dw.com/xml/rss-en-world', name: 'DW News' },
      { url: 'https://www.france24.com/en/rss', name: 'France24' },
      { url: 'https://feeds.npr.org/1004/rss.xml', name: 'NPR World' },
      { url: 'https://feeds.skynews.com/feeds/rss/world.xml', name: 'Sky News' },
      { url: 'https://www.aljazeera.com/xml/rss/all.xml', name: 'Al Jazeera' }
    ]
  };

  let sources = [];
  let activeStateConfig = null;

  if (scope === 'local') {
    activeStateConfig = resolveStateConfig(req.query.state);
    if (activeStateConfig.name === 'Telangana') {
      sources = activeStateConfig.feeds;
    } else {
      const gQuery = activeStateConfig.gnewsQuery || `"${activeStateConfig.name}"`;
      const gUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(gQuery + ' when:7d')}&hl=en-IN&gl=IN&ceid=IN:en`;
      sources = [
        ...(activeStateConfig.feeds || []),
        { url: gUrl, name: 'India Wire', strict: true }
      ];
    }
  } else {
    sources = feedGroups[scope] || feedGroups.national;
  }

  const results = await Promise.all(
    sources.map(async (s) => {
      const xml = await fetchRssWithTimeout(s.url, 5500);
      let items = parseFeedItems(xml, s.name, scope, 35);
      if (scope === 'local') {
        if (activeStateConfig.name !== 'Telangana' || s.strict) {
          items = filterItemsByScope(items, 'local', activeStateConfig);
        }
      } else if (scope === 'national' || scope === 'world') {
        items = filterItemsByScope(items, scope);
      }
      return items;
    })
  );

  const finalItems = mergeAndSortFeeds(results, 45);
  if (finalItems.length === 0) {
    return res.status(502).json({ error: 'Failed to fetch news feed' });
  }

  const scopeTitle = scope === 'local' ? `${activeStateConfig.name} State` : scope;
  const itemsXml = finalItems.map((it) => `    <item>
      <title>${escapeXml(it.title)}</title>
      <link>${escapeXml(it.link)}</link>
      <pubDate>${escapeXml(it.pubDate)}</pubDate>
      <source>${escapeXml(it.publisher)}</source>
      <description>${escapeXml(it.description)}</description>${it.image ? `\n      <enclosure url="${escapeXml(it.image)}" type="image/jpeg" />` : ''}
    </item>`).join('\n');

  const combinedRss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>T&amp;C News Hub (${escapeXml(scopeTitle)})</title>
    <link>https://tastyandcomfort.github.io/news/</link>
    <description>Multi-Source Official RSS Feed</description>
${itemsXml}
  </channel>
</rss>`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  return res.status(200).send(combinedRss);
}
