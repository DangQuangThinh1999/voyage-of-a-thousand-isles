// 10 đề Speaking cố định của lớp (file "Selective Speaking Questions" — Fighter B's class).
// Câu hỏi Part 1/2/3 giữ NGUYÊN VĂN của thầy (chỉ là gợi ý). Bài nói mẫu: teacherTalks1–3.ts (4 bài/đề, ~230 từ, band ~6).
// Bài nói mẫu liền mạch (đọc cho thầy nghe): Mở bài → Thông tin → Câu chuyện → Ý nghĩa & quan điểm → Kết bài.
export interface TTalk { title: string; vi_title: string; en: string; vi: string; vocab: [string, string][] }
export interface TTopic { n: number; icon: string; title: string; vi: string; p1: string[]; cue: string; points: string[]; p3: string[] }

export const TEACHER_TOPICS: TTopic[] = [
  {
    n: 1, icon: '🔵', title: 'Hometown', vi: 'Quê hương',
    p1: ['Where is your hometown?', 'What do you like about it?', 'What don’t you like about it?', 'Is it a good place for young people?', 'Has it changed in the last few years?', 'Do you plan to live there in the future?'],
    cue: 'Describe your hometown.', points: ['Where it is', 'What it is like', 'What people do there', 'And explain what you like most about it'],
    p3: ['What makes a city liveable?', 'Why do people move to big cities?', 'Is it better to live in the city or countryside?', 'How do cities change over time?', 'What problems do big cities often face?', 'How can governments improve living conditions?'],
  },
  {
    n: 2, icon: '🟢', title: 'Work / Study', vi: 'Công việc / Học tập',
    p1: ['What do you do?', 'Why did you choose that job/major?', 'What do you enjoy most about it?', 'What’s the most difficult part?', 'Do you want to change your job/major?', 'Do you prefer studying/working alone or in groups?'],
    cue: 'Describe your dream job/ Describe a course you enjoyed studying.', points: ['What it is', 'How you study it / what you do', 'Why you chose it', 'And explain why you enjoy it'],
    p3: ['What skills are important for work nowadays?', 'Is it hard for young people to find jobs?', 'Should people change jobs often?', 'Do you think work-life balance is important?', 'How will jobs change in the future?', 'Should university be free?'],
  },
  {
    n: 3, icon: '🟣', title: 'Technology', vi: 'Công nghệ',
    p1: ['What technology do you use every day?', 'What app do you use most?', 'Can you live without your phone?', 'Do you prefer a laptop or a smartphone?', 'Are you good with technology?'],
    cue: 'Describe a piece of technology you use every day.', points: ['What it is', 'What you use it for', 'How it helps you', 'And explain why it is important in your daily life'],
    p3: ['How has technology changed communication?', 'Does technology make people lazy?', 'How does technology affect children?', 'Should schools use more technology?', 'Will AI replace human jobs?', 'Is technology always a good thing?'],
  },
  {
    n: 4, icon: '🔴', title: 'Food', vi: 'Đồ ăn',
    p1: ['What food do you like?', 'Do you often eat at restaurants?', 'Can you cook?', 'What is your favourite drink?', 'Do you prefer homemade food or fast food?'],
    cue: 'Describe your favourite restaurant.', points: ['What the restaurant is', 'Where is it', 'When you usually eat it', 'And explain why it is your favourite'],
    p3: ['Why is fast food so popular?', 'Should unhealthy food be restricted?', 'How has food culture changed in your country?', 'Is cooking at home becoming less common?', 'What makes a restaurant good?', 'Is traditional food important?'],
  },
  {
    n: 5, icon: '🟠', title: 'Daily Routine', vi: 'Thói quen hằng ngày',
    p1: ['What’s your daily routine?', 'Are your weekends different?', 'Do you prefer mornings or evenings?', 'What part of the day do you enjoy most?', 'Do you follow a strict routine?'],
    cue: 'Describe your daily routine.', points: ['What you do', 'When you do it', 'How long you spend doing it', 'And explain why you enjoy this part of the day'],
    p3: ['Is having a routine important?', 'How have modern routines changed?', 'Do people have less free time today?', 'How can people manage their time better?', 'Should children have daily routines?'],
  },
  {
    n: 6, icon: '🟡', title: 'Travel', vi: 'Du lịch',
    p1: ['Do you like travelling?', 'What is your favourite place to visit?', 'Do you prefer travelling alone or with others?', 'How often do you travel?', 'What’s your next travel plan?'],
    cue: 'Describe a trip you enjoyed.', points: ['Where you went', 'Who you went with', 'What you did there', 'And explain why it was memorable'],
    p3: ['Why do people travel?', 'How can tourism benefit a country?', 'What problems can tourism create?', 'Do people travel more now than in the past?', 'Is travelling abroad important?', 'Should schools take students on trips?'],
  },
  {
    n: 7, icon: '🟤', title: 'Books & Movies', vi: 'Sách & Phim',
    p1: ['Do you like reading?', 'What kinds of books do you like?', 'Do you prefer movies or books?', 'How often do you watch movies?', 'Who is your favourite actor?'],
    cue: 'Describe a book or movie you enjoyed.', points: ['What the book or movie is', 'When you read / watched it', 'What it is about', 'And explain why you enjoyed it'],
    p3: ['Are books still important today?', 'How do movies influence people?', 'Are movie stars paid too much?', 'Is reading still popular among young people?', 'Should schools encourage reading?', 'How have movies changed over time?'],
  },
  {
    n: 8, icon: '⚪', title: 'Friends & Family', vi: 'Bạn bè & Gia đình',
    p1: ['Are you close to your family?', 'Do you spend much time with friends?', 'What do you usually do with your friends?', 'Do you prefer a big family or a small one?', 'Do you get along well with your siblings?'],
    cue: 'Describe a person you admire.', points: ['Who the person is', 'How you know him/her', 'What kind of person he/she is', 'And explain why you admire this person'],
    p3: ['What makes a good friend?', 'Are family relationships changing?', 'Is it important to live near your family?', 'How do friends influence young people?', 'Should parents be strict or relaxed?'],
  },
  {
    n: 9, icon: '🟨', title: 'Health', vi: 'Sức khỏe',
    p1: ['What do you do to stay healthy?', 'Do you exercise regularly?', 'What food do you avoid?', 'Do you often get sick?', 'Is mental health important to you?'],
    cue: 'Describe a healthy habit you have.', points: ['What the habit is', 'How often you do it', 'How it benefits your health', 'And explain why you think it is important'],
    p3: ['Why is health education important?', 'Should schools teach students about health?', 'Why do some people avoid exercise?', 'How can governments improve public health?', 'Should healthcare be free?', 'How has people’s lifestyle changed?'],
  },
  {
    n: 10, icon: '🟩', title: 'Environment', vi: 'Môi trường',
    p1: ['Do you recycle?', 'Is your area polluted?', 'Do you save energy at home?', 'What environmental problems worry you?', 'Do you use reusable bags?'],
    cue: 'Describe an environmental problem in your area.', points: ['What the problem is', 'Where it happens', 'How it affects people or nature', 'And explain why it is important to solve it'],
    p3: ['What causes pollution?', 'How can individuals protect the environment?', 'Should companies be punished for polluting?', 'Is environmental protection expensive?', 'How can schools teach students to be eco-friendly?', 'Will the environment improve in the future?'],
  },
];
