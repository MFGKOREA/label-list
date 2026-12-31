// ---- 쿠리 두뇌 · 이름 찾기 (발주 품목 · 레시피 · POS 메뉴 · 업체 · 고기 부위 · 가르친 별명을 함수 하나로) ----
// 보는 차례: 같은 이름 → 뜻이 같은 말(어니언 = 양파) → 번호 → 오타(자모 거리) → 이름의 일부. 띄어쓰기는 안 보고, 찾은 자리(s·e)는 원래 글 기준이다.

// ---------- 낱말표 (주방에서 흔히 쓰는 말만. 매장 품목·메뉴 이름은 시트에서 읽는다) ----------
// 영어 낱말 → 한글 소리: 이름이 영어뿐인 레시피에 한글을 붙이고, 영어로 물어도 찾게
const K2_NM_EN = "aglio 알리오 aioli 아이올리 all 올 almond 아몬드 anchovy 앤초비 and 앤 apple 애플 arugula 루꼴라 asparagus 아스파라거스 avocado 아보카도 bacon 베이컨 baguette 바게트 baked 베이크드 balsamic 발사믹 banana 바나나 basil 바질 batter 배터 bbq 바베큐 bean 빈 beef 비프 beer 비어 bell 벨 berry 베리 big 빅 bisque 비스크 black 블랙 blade 블레이드 blend 블렌드 block 블록 blossom 블라썸 blue 블루 blueberry 블루베리 boiled 보일드 bone 본 bouillon 브이용 bowl 보울 box 박스 braised 브레이즈드 bread 브레드 breast 브레스트 brioche 브리오슈 broccoli 브로콜리 brown 브라운 brownie 브라우니 brunch 브런치 brussels 브뤼셀 burger 버거 burrata 부라타 butter 버터 cabbage 양배추 caesar 시저 cake 케이크 calamari 칼라마리 caper 케이퍼 caramel 카라멜 carbonara 까르보나라 carrot 당근 cauliflower 콜리플라워 celery 셀러리 cheddar 체다 cheese 치즈 cherry 체리 chicken 치킨 chili 칠리 chip 칩 chipotle 치폴레 chocolate 초콜릿 chop 찹 chopped 찹 chunk 청크 ciabatta 치아바타 cider 사이다 citrus 시트러스 clam 클램 classic 클래식 coating 코팅 coconut 코코넛 coffee 커피 cola 콜라 coke 콜라 cold 콜드 coleslaw 코울슬로 comb 콤 compote 콤포트 confit 콩피 cooked 쿡 cookie 쿠키 corn 콘 crab 크랩 cranberry 크랜베리 cream 크림 creamy 크리미 crispy 크리스피 crumb 크럼 crumble 크럼블 crust 크러스트 cube 큐브 cucumber 오이 curry 커리 cut 컷 cutting 커팅 dark 다크 deep 딥 demi 데미 dessert 디저트 dice 다이스 diced 다이스 dill 딜 dip 딥 docking 도킹 double 더블 dough 도우 dressing 드레싱 dried 드라이드 dry 드라이 duck 덕 e 에 edge 엣지 egg 에그 eggplant 가지 espresso 에스프레소 extra 엑스트라 feta 페타 filet 휠렛 fillet 필렛 finger 핑거 fish 피쉬 flake 플레이크 flour 플라워 forest 포레스트 four 포 french 프렌치 fresh 프레쉬 fried 프라이드 fries 프라이 fritto 프리또 frozen 프로즌 fruit 프루트 garden 가든 garlic 갈릭 garlicky 갈릭키 garnish 가니쉬 ginger 진저 glaze 글레이즈 glazed 글레이즈드 golden 골든 gorgonzola 고르곤졸라 gouda 고다 grain 그레인 grana 그라나 grand 그랑 grape 그레이프 grapefruit 자몽 gravy 그레이비 green 그린 grilled 그릴드 half 하프 ham 햄 hamburg 함박 herb 허브 honey 허니 hot 핫 house 하우스 ice 아이스 icecream 아이스크림 iced 아이스 in 인 italian 이탈리안 jalapeno 할라피뇨 jam 잼 jambon 잠봉 juice 주스 kale 케일 ketchup 케찹 kids 키즈 kimchi 김치 lamb 램 lasagna 라자냐 latte 라떼 layer 레이어 leek 대파 lemon 레몬 lettuce 양상추 lime 라임 linguine 링귀니 lobster 랍스터 luxe 럭스 mad 매드 mandarin 만다린 mandarine 만다린 mango 망고 maple 메이플 marinade 마리네이드 marinara 마리나라 marinated 마리네이드 mash 매쉬 mashed 매쉬드 mayo 마요 mayonnaise 마요네즈 meat 미트 meatball 미트볼 menu 메뉴 mild 마일드 milk 밀크 mini 미니 mint 민트 mix 믹스 mixed 믹스드 moon 문 mozzarella 모짜렐라 mushroom 머쉬룸 mussel 홍합 mustard 머스타드 myeongran 명란 noodle 누들 octopus 문어 of 오브 oil 오일 olio 올리오 olive 올리브 onion 어니언 orange 오렌지 oregano 오레가노 original 오리지널 oven 오븐 oyster 오이스터 padano 파다노 pan 팬 pancake 팬케이크 panini 파니니 paprika 파프리카 parfait 파르페 parmesan 파마산 parsley 파슬리 pasta 파스타 paste 페이스트 patty 패티 peach 피치 peanut 피넛 penne 펜네 pepper 페퍼 pepperoni 페퍼로니 pesto 페스토 petit 쁘띠 pickle 피클 pickled 피클 pineapple 파인애플 pistachio 피스타치오 pizza 피자 plate 플레이트 platter 플래터 pork 포크 portion 포션 potato 포테이토 powder 파우더 prawn 새우 premium 프리미엄 prep 프랩 prosciutto 프로슈토 puree 퓨레 purple 퍼플 quinoa 퀴노아 radish 래디쉬 ragu 라구 rainbow 레인보우 rape 라페 rapee 라페 ready 레디 recipe 레시피 red 레드 relish 렐리쉬 rib 립 ribeye 립아이 rice 라이스 ricotta 리코타 rigatoni 리가토니 risotto 리조또 roast 로스트 roasted 로스티드 roll 롤 roma 로마 romaine 로메인 rose 로제 rosemary 로즈마리 rucola 루꼴라 salad 샐러드 salami 살라미 salmon 연어 salsa 살사 salt 솔트 salted 솔티드 sandwich 샌드위치 sauce 소스 sausage 소시지 saute 소테 sauteed 소테 scallion 쪽파 scallop 관자 scapes 스케이프 seafood 씨푸드 seasonal 시즈널 seasoned 시즌드 seasoning 시즈닝 shredded 슈레드 shrimp 쉬림프 side 사이드 signature 시그니처 sizzling 시즐링 slice 슬라이스 sliced 슬라이스 smoked 스모크드 smoky 스모키 snowing 스노잉 soda 소다 sorbet 소르베 soup 수프 sour 사워 sourdough 사워도우 sous 수 soy 소이 spaghetti 스파게티 special 스페셜 spicy 스파이시 spinach 시금치 spread 스프레드 sprout 스프라우트 squid 오징어 steak 스테이크 stew 스튜 stock 스톡 strawberry 딸기 strip 스트립 sugar 슈가 swap 스왑 sweet 스위트 syrup 시럽 tartar 타르타르 tender 텐더 tenderloin 안심 teriyaki 데리야끼 thawing 해동 tiramisu 티라미수 toast 토스트 toktok 톡톡 tomato 토마토 topping 토핑 trimming 트리밍 truffle 트러플 tteokbokki 떡볶이 tuna 참치 vanilla 바닐라 vegetable 베지터블 vide 비드 vinegar 비네거 water 워터 whipped 휘핑 whipping 휘핑 white 화이트 whole 홀 wild 와일드 wine 와인 with 위드 wrap 랩 yogurt 요거트 yuzu 유자 zucchini 주키니 blanc 블랑 cabernet 까베르네 chardonnay 샤도네이 chianti 끼안티 cremant 크레망 malbec 말벡 merlot 메를로 montepulciano 몬테풀치아노 moscato 모스카토 noir 누아 pinot 피노 prosecco 프로세코 riesling 리슬링 riserva 리제르바 rosso 로쏘 sangiovese 산지오베제 sauvignon 소비뇽 shiraz 쉬라즈 syrah 시라 trebbiano 트레비아노";
// 뜻이 같은 말(표기 흔들림 · 줄임말 · 흔한 오타까지): 앞이 대표, 뒤가 그 대신 쓰는 말
const K2_NM_SYN = "마늘=갈릭,통마늘 양파=어니언,어니온,오니언 버섯=머쉬룸,머슈룸 감자=포테이토,포테토 새우=쉬림프,슈림프 계란=달걀,에그,게란 튀긴=프라이드,후라이드,튀김 구운=로스티드,로스트,그릴드,베이크드 삶은=보일드 매시드감자=매시드포테이토,매시포테이토,매쉬드감자,매쉬감자,으깬감자,매시드포테토 매시드=매쉬드 냉동=프로즌 사과=애플 당근=캐롯,캐럿 해산물=씨푸드,시푸드,해물 조개=클램,바지락,조갯 파프리카=벨페퍼,피망 후추=블랙페퍼,흑후추,통후추 식초=비네거,비네가,비니거 쪽파=그린어니언,실파 마늘종=마늘쫑,갈릭스케이프 방울양배추=브뤼셀스프라우트,미니양배추 방울토마토=체리토마토,방토 오징어=칼라마리,깔라마리 소르베=샤베트,셔벗,샤벳 스톡=스탁 블록=블럭 리조또=리조토 까르보나라=카르보나라 라자냐=라자니아,라쟈냐,라자나 브이용=부용,부이용 소시지=소세지,쏘세지,쏘시지 케찹=케첩,케챱,캐찹,캐첩 머스타드=머스터드,머스타트 깜빠뉴=캄파뉴,깜파뉴,캄빠뉴,캉파뉴 모짜렐라=모차렐라,모짜 파마산=파르메산,파르마산 고르곤졸라=고르곤 감자튀김=감튀,프렌치프라이,후렌치후라이,프랜치프라이 올리브오일=올리브유 스파게티=파스타면,스파게티면 레드양파=적양파,자색양파,레드어니언 아이스크림=아스크림 바베큐=바비큐 주스=쥬스 루꼴라=루콜라,루골라 트러플=트뤼플,트러풀 프랩=프렙,프래프 부채살=부챗살,부챠살,부채쌀,블레이드 채끝=채끝등심,채끗,스트립로인,스트립 우대갈비=우대갈빗살 티라미수=티라미슈,티라미스 치폴레=치플레,치폴래 안심=휠렛,필렛,휠레,필레,텐더로인 플래터=플레터 샐러드=셀러드 케이크=케익,케잌 드레싱=드래싱 크리스피=크리스티 세제=세정제 휴지=화장지 페이퍼타올=페이퍼타월,키친타올,키친타월 비닐장갑=위생장갑,일회용장갑 핸드솝=핸드워시,물비누,손비누,손세정제 식기세척기=식세기 소독제=소독약 후라이팬=프라이팬,코팅팬 김치볶음밥=김볶밥 물티슈=물티쉬 까페=카페 타바스코=핫소스 커피=원두,커피원두,원두커피 대두유=식용유,콩기름,튀김유,튀김기름 앤초비=엔초비,엔쵸비,앤쵸비,안초비 할라피뇨=할라페뇨,할라피노 쥬시=주시 그라나파다노=그라나빠다노 파슬리=파세리 마요네즈=마요네스 스테이크=스테익,스테잌 바게트=바게뜨 닭가슴살=치킨브레스트,닭가슴 치킨=닭고기 소고기=쇠고기 냅킨=넵킨 호일=은박지,포일 종량제봉투=쓰레기봉투 빨대=스트로우,스트로 해동=또잉,쏘잉 딸기=스트로베리 파인애플=파인애풀 플라워=밀가루 분말=파우더,가루 데미글레이즈=데미글라스,데미그라스,데미소스 도우=피자도우 간마늘=다진마늘,마늘다짐,갈은마늘 흰색=하얀색,하얀,흰 검정=검정색,검은색,검은,까만색,까만 파랑=파랑색,파란색,파란 노랑=노랑색,노란색,노란 레드=빨강,빨강색,빨간색,빨간 s=스몰 m=미디움,미디엄 l=라지 a1=에이원 음료=음료수 스모키=스모크드,스모크,훈제,훈연 튀긴마늘=마늘칩,갈릭칩 고춧가루=고추가루,고추분말 탄산=탄산가스 샤도네이=샤르도네,샤도네 소비뇽=쇼비뇽 끼안티=키안티 메를로=멜롯 까베르네=카베르네 누아=누와르,느와르";
// 이름 한가운데 있어도 낱말로 칠 두 글자 말(위 표의 말도 모두 그렇게 본다). 이 밖의 두 글자는 이름의 첫머리·끝말일 때만
const K2_NM_FOOD = "소스 치즈 버터 크림 오일 하몽 날치 명란 관자 폭립 우유 연어 참치 문어 바질 허브 레몬 자몽 유자 딸기 포도 시럽 원두 커피 녹차 홍차 와인 맥주 식빵 도우 피클 베리 김치 볶음 스프 피자 라구 라페 장갑 봉투 수세 행주 유산 여과 냅킨 빨대 호일 은박 소금 설탕 고추 마요 치킨 가슴 갈비 떡갈 만두 우동 라면 분말 시즈닝 새송이 느타리 락스 린스 수저 포크 나이프 접시 테이프 필터 단무 옥수 옥수수 밀대 두부 상추 양상추 양배추 시금치 피망 오이 호박 고구마 바나나 망고 키위 체리 콜라 사이다 탄산 펩시 고기 등심 목살 삼겹 차돌 생면 티슈 타올 타월 포대 절임 생수 이스트 특란";
// 다른 낱말의 앞부분일 뿐인 것: 스프레드의 '스프' · 오이스터의 '오이' · 애플민트의 '애플(사과)'
const K2_NM_INSIDE = { "스프": /^레드/, "오이": /^스터/, "콜라": /^비/, "사과": /^(?:민트|제로)/ };
// 한 글자여도 이름의 첫머리·끝말로 찾아 볼 말(빵 재고 → 식빵 · 빵봉투)
const K2_NM_ONE = new Set("빵 면 컵 랩 햄 잼 떡 콩 꿀 쌀 립".split(" "));

// 이름으로 치지 않는 말 — 첫머리만 맞아도 되는 것(재고는 · 발주서 · 오늘도)과 낱말이 똑같아야 하는 것
const K2_NM_STEM = new RegExp("^(?:" + ("재고 제고 발주 입고 주문 배송 택배 사용 소진 추천 예상 예측 지우 지워 지키 지켜 지킨 필요 부족 모자 남은 남아 남았 남는 수량 단위 규격 단가 가격 원가 금액 얼마 언제 어디 어떻 어때 어떤 무엇 뭐 몇 누가 누구 왜 "
  + "오늘 내일 모레 어제 그제 그저 엊그 글피 지금 현재 방금 아까 이번 다음 지난 저번 요번 이따 나중 벌써 아직 매일 매주 주말 평일 월요 화요 수요 목요 금요 토요 일요 아침 점심 저녁 오전 오후 새벽 시간 분정 날짜 요일 날씨 "
  + "레시피 계량 배합 재료 방법 유통 보관 제조 만드 만들 만든 넣 빼 꺼내 녹이 올라오 올라와 올라가 올라간 올라온 올랐 올려 내려 내리 시키 시켜 시킨 시킬 시켰 들어 나가 나갔 나왔 나와 팔리 팔린 팔렸 팔아 판매 매출 손님 객수 객단 테이블 매장 직원 점장 매니 사장 본사 업체 거래 종류 품목 품묙 목록 리스트 이름 번호 코드 위치 "
  + "사진 화면 버튼 어플 설정 알림 메모 기록 입력 저장 전송 확인 체크 점검 마감 오픈 영업 휴무 휴일 공휴 행사 이벤트 할인 쿠폰 이용권 식사권 가이드 멤버 전부 전체 모두 모든 각각 합계 총 평균 비교 차이 정리 보고 알려 보여 말해 설명 계산 기억 예정 도착 가능 "
  + "있는 있어 있나 있을 있지 없는 없어 없나 없을 없지 많이 많은 많아 적게 적은 조금 정도 이상 이하 미만 초과 나머지 그거 이거 저거 그것 이것 그럼 그리 그런 그래 이런 저런 하고 하면 해줘 해서 했어 했는 했나 했지 할까 한번 다시 다른 같은 같이 함께 먼저 제일 가장 진짜 정말 너무 완전 혹시 근데 그냥 바로 빨리 "
  + "주세 줘요 주면 타임 배치 오더 그램 그람 킬로 키로 리터 미리 센치 묶음 낱개 개입 한개 두개 쿠리 피클아 클로드 안녕 고마 감사 수고 미안 죄송 스케줄 스케쥴 근무 휴가 월급 급여 인건비 손익 원산지").split(" ").join("|") + "|주방(?!세|타)|고르(?!곤)|알리(?!오)|올리(?!오|브|고당))");
const K2_NM_STOP = new Set(("신규 중단 통합 단발 단발성 업소용 전용 식품용 사이즈 크기 색깔 냉장고 냉동고 냉동실 냉장실 상온 실온 메뉴 음식 요리 식사 재고표 재고량 수입 개당 한국 바이 우리 대한 이관 본체 부품 기계 장비 기름 물건 물품 제품 상품 자재 식자재 식재료 원재료 반찬 간식 직원식 라인 파트 담당 상하 원물 완제 가공 포장 파트너 데이 "
  + "준비 시작 완료 관련 대신 말고 빼고 위주 순서 순위 상위 하위 최근 과거 미래 여기 거기 저기 요즘 이제 앞으로 계속 항상 가끔 자주 보통 대충 대략 약간 거의 아마 만약 일단 우선 특히 문제 이유 원인 결과 상황 상태 조건 기준 경우 부분 일반 기본 특별 고급 신선 라벨 스티커 인치 foh boh pos gw mis fc app ea pk box btl kg ml cm "
  + "인쇄 요청 이용 제거 측정 소독 세척 정지 설문 사이 아이 애기 나라 미수 기획 식품 푸드 식용 업소 핸드 파워 평판 철수 국산 시트 로스 보일 이다 스스로 사용중단 "
  + "프로 퍼센트 데이터 사이트 실제 아이디 테스트 드라이브 드라이버 타이머 슬라이드 리소스 마우스 브랜치 게이트 키보드 컴퓨터 노트북 프린터 모니터 인터넷 핸드폰 휴대폰 전화 문자 카톡 메일 이메일 파일 폴더 링크 주소 로그인 업데이트 버전 시스템 프로그램 에이전트 한국어 한국인 영어 그러나 케이스 베스트 시리즈 페스타 메뉴얼 매뉴얼 라이브 라이트 라이프 와이드 프린트 플러스 포스트 레스토랑 디바이스 셀렉트 수정 버리 하지 온수").split(" "));
// 색 · 모양 · 손질 · 꾸밈 말: 혼자서는 이름으로 안 보고(블랙 · 슬라이스), 다른 말과 이어질 때만 쓴다(블랙 체리)
const K2_NM_WEAK = new Set(("블랙 화이트 레드 그린 블루 스위트 크리스피 크리미 스모키 스모크 스모크드 훈제 훈연 미니 빅 더블 하프 골든 슬라이스 다이스 찹 컷 커팅 믹스 파우더 분말 가루 페이스트 블록 큐브 청크 농축액 엑기스 후레이크 또잉 해동 구운 튀긴 삶은 매시드 냉동 냉장 생 깐 홀 쿡 박스 포션 프랩 프렙 플레이트 보울 와일드 무염 프레시 후레시 톡톡 가든 하우스 포레스트 팬 로마 스트립 본 인 위드 앤 올 드라이 워크인 "
  + "용기 무지 로고 메인 제로 월드 연회 도시락 베이스 대형 중형 소형 특대 검정 검정색 검은 검은색 까만 까만색 흰 흰색 하얀 하얀색 갈색 파랑 파랑색 파란 파란색 빨강 빨강색 빨간 빨간색 노랑 노랑색 노란 노란색 세트 단품 추가 리필 무료 유료 사이드 골고루 국내산 미국산 호주산 캐나다산 세척기 제빙기 머리 뚜껑 바디 홀더 바닥 가스 위생 원액 농축 원형 사각 식기 기물 건조 숙성 자숙 싱글 커플 패밀리 키즈 디너 런치 브런치 스페셜 프리미엄 클래식 오리지널 시그니처 매드 매드갈릭 매드포갈릭 mg mfg 쓰레기").split(" ").map(k2N_));
// 잘못 누르기 쉬운 자모(소리가 비슷함 · 휴대폰에서 같은 단추나 옆 단추). 짧은 말은 이런 차이일 때만 오타로 고친다: 덕갈비 → 떡갈비 (데이터 → 그레이터는 아님)
const K2_NM_SLIP = "ㄱㄲㅋ ㄷㄸㅌ ㅂㅃㅍ ㅅㅆㅎ ㅈㅉㅊ ㄴㄹ ㄴㅁㅇ ㅇㅎ ㅏㅑㅓㅘ ㅓㅕㅗㅝ ㅗㅛㅜ ㅜㅠㅡ ㅡㅣㅢ ㅗㅡ ㅐㅔㅒㅖㅏ ㅔㅓ ㅙㅞㅚㅔ ㅟㅣ ㅂㅈ ㅈㄷ ㄷㄱ ㄱㅅ ㅁㄴ ㄴㅇ ㅇㄹ ㄹㅎ ㅋㅌ ㅌㅊ ㅊㅍ ㅛㅕ ㅕㅑ ㅑㅐ ㅓㅏ ㅏㅣ ㅠㅜ".split(" ");
const K2_NM_SET = new Set("세트 브런치 키즈 커플 패밀리".split(" ")); // 꾸밈말이지만 메뉴에서는 묶음 이름: '브런치 몇 개 나갔어'
// 이름 뒤에 띄지 않고 붙는 말(등심재고 · 양파몇개) · 앞에 붙는 말(오늘등심)
const K2_NM_SUF = /^(?:재고|발주|입고|주문|사용|소진|추천|예상|레시피|프랩|프렙|몇|얼마|언제|오늘|내일|어제|지금|현재|남|모자|부족|충분|없|있|시켜|시킨|시킬|시켰|시키|넣|빼|들어|왔|오나|와요|와\?|만들|하나|한개|두개|세개|개(?:$|[^가-힣]|[씩는은도만야나정쯤요로를가에이면남있없더사시주들보])|박스|팩|봉(?!투)|통(?!마|감|후|조)|병|캔|포션|해동|원가|단가|가격|유통|보관|위치|수량|판매|팔|나갔|나가|나왔|나와|주세|줘|알려|보여|뭐|어때|어떻|관련|종류|전부|말고|빼고|대신|같은|정도|쯤|갯수|개수|량|양이|양은|어디|기준|합계|총|확인|체크|메뉴|손질|준비|하는법|만드|더(?!블)|좀|거(?:$|[^가-힣]|[는은도만야랑로요])|꺼|것|짜리|인가|인지|입니|이네|이지|이죠|이고|이며|들|류|\d)/;
const K2_NM_PRE = /^(?:오늘|내일|낼|어제|모레|지금|현재|이번주|다음주|지난주|이번|다음|지난|그럼|혹시|근데|그리고|남은|우리|매장|냉동|냉장|국내산|미국산|호주산|추가|일반|기본|\d+)+$/;
const K2_NM_LEAD = /^(?:오늘|내일|어제|모레|지금|이번주|다음주|지난주|우리|매장|남은)(?=[가-힣]{2})/;
// 이름과 똑같이 생긴 보통 말 [앞에 이런 글이 있으면, 뒤에 이런 글이 오면] 이름이 아님: 몇 가지 · 안심하고 쓰세요 · 한 타임 · 사과할게 · 오일 뒤
const K2_NM_HOMO = { "가지": [/(?:몇|한|두|세|네|다섯|여섯|여러|모든|각|이런|그런|저런|다른|어떤|어느|같은|종류|\d)$/, /^고/], "안심": [null, /^(?:하|해|돼|되|할|스럽|이되|이돼|이된|이안)/], "타임": [/(?:몇|한|두|세|네|\d)$/, null], "사과": [null, /^(?:하|해|할|드려|드리|드립|를하|를해|문)/], "오일": [/(?:십|월|\d)$/, /^(?:후|뒤|전(?![부체])|간|마다|치|안에|차|이내)/] };
const K2_NM_KIN = /펫|키즈|쁘띠/g;
const K2_NM_KINDS = ["item", "prep", "line", "menu", "vendor", "meat"];

const K2_NM_SOUND = (() => { const m = new Map(), a = K2_NM_EN.split(" "); for (let i = 0; i + 1 < a.length; i += 2) m.set(a[i], a[i + 1]); return m; })();
// 영어 낱말의 한글 소리(여러 개 꼴 s 는 떼고도 봄). 모르면 ""
function k2NmSound_(w) { return K2_NM_SOUND.get(w) || (w.length > 3 && w.slice(-1) === "s" ? K2_NM_SOUND.get(w.slice(0, -1)) || (w.slice(-2) === "es" ? K2_NM_SOUND.get(w.slice(0, -2)) : "") || "" : ""); }
const K2_NM_SAME = (() => { const m = new Map(); K2_NM_SYN.split(" ").forEach((g) => { const p = g.split("="), k = k2N_(p[0]); m.set(k, k); p[1].split(",").forEach((v) => m.set(k2N_(v), k)); }); return m; })();
const k2NmRep_ = (w) => { const h = /^[a-z]+$/.test(w) ? k2N_(k2NmSound_(w)) : ""; return K2_NM_SAME.get(h) || h || w; }; // 영어 낱말의 대표 말: slice → 슬라이스 · prep → 프랩
const K2_NM_SAMERE = new RegExp(Array.from(K2_NM_SAME.keys()).sort((a, b) => b.length - a.length).join("|"), "g");
const K2_NM_VOC = new Set(K2_NM_FOOD.split(" ").concat(Array.from(K2_NM_SOUND.values()), Array.from(K2_NM_SAME.keys())).map(k2N_).filter((w) => w.length >= 2 && !K2_NM_WEAK.has(w) && !/^[sml]$/.test(K2_NM_SAME.get(w) || ""))); // 크기 말은 뺌: '미디어'를 미디엄(M)의 오타로 보지 않게

// 글 → 견줄 꼴 { t: 고른 글(띄어쓰기 없음), s·e: 글자마다 원래 자리, w: 글자마다 몇째 낱말, p: 몇째 토막(줄바꿈·쉼표·괄호로 나눔) }. 고르는 법은 k2N_ 와 같되 자리를 잃지 않게 글자마다 옮긴다
function k2NmText_(x) {
  const q = String(x == null ? "" : x).normalize("NFC").replace(/&(?:amp|#0?38);|https?:\/\/\S+/gi, (m) => " ".repeat(m.length)), T = { t: "", s: [], e: [], w: [], p: [] }, re = /[0-9a-z가-힣½]+/gi;
  let m, n = 0, p = 0, last = 0;
  while ((m = re.exec(q))) {
    const gap = q.slice(last, m.index), num = /\d$/.test(q.slice(0, last)) && /^\d/.test(m[0]); last = m.index + m[0].length;
    if (n && (/[\n?!;|·~+()[\]"]|[.,:/]\s/.test(gap) || (!num && /[,:/]/.test(gap)))) p++;
    const w = m[0].toLowerCase().replace(/수프/g, "스프").replace(/쉬/g, "시").replace(/컬/g, "콜");
    for (let i = 0; i < w.length; i++) for (const c of w[i] === "½" ? "12" : w[i]) { T.t += c; T.s.push(m.index + i); T.e.push(m.index + i + 1); T.w.push(n); T.p.push(p); }
    n++;
  }
  return T;
}
// 뜻까지 고른 글 { t, a·b: 글자마다 T.t 에서의 자리 }: 영어 낱말 → 한글 소리, 같은 뜻 말 → 대표 말
function k2NmMean_(T) {
  let t = "", m, p = 0; const a = [], b = [], o = { t: "", a: [], b: [] }, L = T.t.length;
  for (let i = 0; i < L;) {
    let j = i + 1; const az = /[a-z]/.test(T.t[i]); if (az) while (j < L && T.w[j] === T.w[i] && /[a-z]/.test(T.t[j])) j++;
    const h = az ? k2N_(k2NmSound_(T.t.slice(i, j))) : "";
    if (h) for (const c of h) { t += c; a.push(i); b.push(j); } else for (let k = i; k < j; k++) { t += T.t[k]; a.push(k); b.push(k + 1); }
    i = j;
  }
  const copy = (i, j) => { for (let k = i; k < j; k++) { o.t += t[k]; o.a.push(a[k]); o.b.push(b[k]); } };
  K2_NM_SAMERE.lastIndex = 0;
  while ((m = K2_NM_SAMERE.exec(t))) {
    const i = m.index, j = i + m[0].length, x = a[i], y = a[j - 1];
    // '재고에 그거'의 '에그'처럼 낱말 가운데서 다음 낱말로 걸친 것 · 쉼표를 넘은 것은 안 바꿈
    if (T.w[x] !== T.w[y] && (T.p[x] !== T.p[y] || (x > 0 && T.w[x - 1] === T.w[x]))) { K2_NM_SAMERE.lastIndex = i + 1; continue; }
    const h = K2_NM_SAME.get(m[0]); if (h === m[0]) continue;
    copy(p, i); for (const c of h) { o.t += c; o.a.push(x); o.b.push(b[j - 1]); } p = j;
  }
  copy(p, t.length); return o;
}

// ---------- 프랩 시트 이름 ↔ 레시피 (앱 prepPdfOf 와 같은 차례: 매장이 정한 짝 → 이름 비슷함 → 번호) ----------
// 두 글자 겹침 비율(0~1)
function k2NmDice_(a, b) {
  if (a === b) return a ? 1 : 0; if (a.length < 2 || b.length < 2) return 0;
  const m = new Map(); let n = 0; for (let i = 0; i + 1 < a.length; i++) { const k = a.substr(i, 2); m.set(k, (m.get(k) || 0) + 1); }
  for (let i = 0; i + 1 < b.length; i++) { const k = b.substr(i, 2), c = m.get(k); if (c) { n++; m.set(k, c - 1); } }
  return 2 * n / (a.length + b.length - 2);
}
// 견줄 열쇠: 뜻까지 고르고, 레시피마다 붙었다 안 붙었다 하는 말(프랩 · 포션 · 해동)은 뗌. 괄호 속까지 넣은 것도 함께
function k2NmKeys_(s) { return [String(s || "").replace(/\([^)]*\)/g, " "), String(s || "")].map((x) => k2NmMean_(k2NmText_(x)).t.replace(/프랩|포션|해동/g, "")).filter((x, i, a) => x && a.indexOf(x) === i); }
// 레시피 id → [프랩 시트 이름]. 매장이 정한 짝(prepMap)이 지금 없는 레시피를 가리키면 레시피가 빠진 것이므로 이름이 똑같을 때만 잇는다
function k2NmSheet_(E, recs) {
  return k2Once_(E, "nmSheet", () => {
    E.kv.need(["master.prep", "prepMap"]);
    const out = new Map(), pm = k2Obj_(E, "prepMap"), P = recs.filter((r) => r.kind === "prep"), K = P.map((r) => [r.name, r.short].concat(r.kos).map(k2NmKeys_).reduce((p, q) => p.concat(q), []));
    k2Rows_(E, "master.prep").forEach((x) => {
      if (!x.name) return; const n = String(x.name).trim(), ks = k2NmKeys_(n), to = typeof pm[x.name] === "string" ? pm[x.name] : ""; let r = to ? P.find((p) => p.name === to) : null, sc = 0;
      if (!r) {
        const v = K.map((k) => Math.max.apply(null, [0].concat(k.map((a) => Math.max.apply(null, [0].concat(ks.map((b) => k2NmDice_(a, b)))))))), i = v.reduce((q, y, j) => (y > v[q] ? j : q), 0), c = to || !x.code ? -1 : P.findIndex((p, j) => p.code === String(x.code) && v[j] >= 0.3);
        sc = v[i] || 0; r = sc >= (to ? 0.99 : 0.76) ? P[i] : c >= 0 ? P[c] : sc >= (to ? 0.99 : 0.66) ? P[i] : null;
      }
      if (r) { if (!out.has(r.id)) out.set(r.id, []); out.get(r.id).push(n); }
    });
    return out;
  });
}
// 한글 이름이 없는 레시피에 이름 붙이기: 프랩 시트 이름 → 영어 낱말의 한글 소리(모르는 낱말이 있으면 안 붙임). 재료 칸에서 온 이름('… or …')보다는 프랩 시트 이름을 앞에 둔다
function k2KoFill_(E, recs) {
  const S = k2NmSheet_(E, recs);
  recs.forEach((r) => {
    const s = S.get(r.id) || []; if (s.length && (!r.ko || (r.ko !== r.short && s.indexOf(r.ko) < 0))) r.ko = s[0];
    s.forEach((n) => { if (r.kos.indexOf(n) < 0) r.kos.push(n); });
    if (!r.ko) { let ok = /[A-Za-z]/.test(r.name); const t = r.name.replace(/_/g, " ").replace(/[A-Za-z]+/g, (w) => { const h = k2NmSound_(w.toLowerCase()); if (!h) ok = false; return h; }); if (ok) r.ko = t.trim(); }
  });
  return recs;
}


// ---------- 찾는 표 ----------
// 품목 이름을 사람이 부르는 꼴로: [[글, 무게]] 1 = 온 이름 · 0.97 = 괄호·규격·포장 말을 뺀 것 · 0.95 = 앞의 상표나 밑줄 뒤 말만 · 0.85 = 괄호 속 말
function k2NmForms_(name) {
  const n = String(name).trim(), out = [[n, 1]], put = (x, w) => { const t = String(x).trim(); if (t) out.push([t, w]); };
  const size = (x) => x.replace(/[_\-\s]*\d+\s*(?:개|pk|ea|box|박스|팩)?\s*(?:단위|이상)\s*발주.*$/i, "").replace(/단위\s*발주.*$|_?사용중단|단발성|_?신규$/g, "").replace(/\d[\d.,\/*×~x\-]*\s*(?:kg|g|ml|l|ea|pk|box|btl|cm|mm|oz|인치|리터|미|매|입|구|개|장|도(?=인쇄)|칠부)?(?![a-z])(?:\s*\/\s*(?:pk|ea|box))?/gi, " ").trim();
  const flat = (x) => x.replace(/^[^()]*\)/, "").replace(/\([^)]*\)?/g, " "), core = n.replace(/^냉동[_\s]*/, "");
  put(flat(n).replace(/_/g, " "), 0.97); put(size(flat(core).replace(/_/g, " ")), 0.97);
  core.split(/_|-(?=[가-힣])/).forEach((g, i) => {
    const t = size(flat(g)), h = size(g.split("(")[0]), b = t.replace(/^[A-Za-z0-9]{1,3}(?:-?\d)?\s*(?=[가-힣]{2})/, ""), w = i ? 0.95 : 0.97;
    if (i && (k2N_(t).length < 3 || /로고|발주|산$|^ea$/i.test(t) || K2_NM_STOP.has(t) || K2_NM_WEAK.has(k2N_(t)))) return;
    put(t, w); if (h !== t) put(h, w); if (b !== t) put(b, 0.95);
    const v = /^([무파])채$/.exec(b.trim()); if (v) put(v[1], 0.95); // 무채 → '무'라고만 해도
  });
  (n.match(/\(([^)]+)\)/g) || []).forEach((p) => p.slice(1, -1).split("/").forEach((x) => { if (k2N_(x).length >= 3 && !/\d|발주|월드/.test(x)) put(x, 0.85); }));
  return out;
}
// POS 메뉴 이름의 꼬리표([DPF] · 잘린 '[스크래' · _영화 · 50% · 무료 이용권)를 뗀 이름. 메뉴 모듈의 k2MenuBase_ 와 같은 규칙
const k2NmPos_ = (m) => [/\[[^\]]*(?:\]|$)/g, /\s무료\s*이용권\s*$/, /_(?:영화|T ?Day|티데이|신규매장|스크래치|생일|쿠폰|패밀리)\s*$/i, /\d+\s*%\s*$/].reduce((b, re) => b.replace(re, " "), String(m || "")).replace(/\s+/g, " ").trim();
const K2_NM_NOTMENU = /이용권|식사권|쿠폰|가이드|혜택|조정용|바우처|상품권/; // 음식이 아닌 POS 줄

// 찾는 표 { ents:[{kind, id, name, obj, hid, names}], al:[{x: ents 번호, r: 고른 이름, c: 뜻까지 고른 이름, w: 무게, tag, p: 이름에 쉼표·괄호가 있는가, j: 자모, k: 허용 오타}],
//  R·C: 이름 → al 번호들, code: 품목코드 → 품목, rc: 레시피 번호 → ents 번호들, big: 모든 이름을 이은 글(ax: 몇째 이름의 al · at: 자리 · ln: 길이 · ab: 글자마다 1 = 낱말 첫머리 · 0 = 가운데, 괄호 속이면 +2), pc: 오타 찾기용 조각 }
function k2Idx_(E) {
  return k2Once_(E, "names", () => {
    const items = k2Items_(E), recs = k2Recs_(E), md = E.kv.list("menuDay.").slice(-8), mo = E.kv.list("misOrder.").slice(-24); // 메뉴는 요일마다 달라 한 주치를 본다
    E.kv.need(["itemCfg", "map", "vendorCfg", "menuNow"].concat(md, mo));
    const I = { ents: [], al: [], R: new Map(), C: new Map(), code: new Map(k2ByCode_(E)), rc: new Map(), byId: new Map() }, seen = new Set();
    const ent = (kind, key, name, obj, more) => { const id = kind + ":" + key; if (!I.byId.has(id)) { I.byId.set(id, I.ents.length); I.ents.push(Object.assign({ kind: kind, id: id, name: name, obj: obj, hid: 0 }, more)); } return I.byId.get(id); };
    const add = (x, text, w, tag) => {
      const T = k2NmText_(text), r = T.t, one = /^(?:menu|vendor)$/.test(I.ents[x].kind) && tag !== "가르침"; // '물' 같은 한 글자 메뉴는 아무 데나 걸려서 뺌
      if (!r || seen.has(x + "|" + r) || (r.length < 2 && one)) return; seen.add(x + "|" + r);
      const M = k2NmMean_(T); if (w < 1 && (K2_NM_WEAK.has(M.t) || K2_NM_STOP.has(M.t) || (M.t.length < 4 && K2_NM_STEM.test(M.t)))) return; // '유리잔_Box단위 발주' → 'Box' 같은 조각
      const k = I.al.length, src = String(text).normalize("NFC"), par = []; let d = 0; for (const c of src) { if (c === "(" && src.indexOf("(") > 0) d++; for (let i = 0; i < c.length; i++) par.push(d > 0); if (c === ")" && d) d--; }
      const cut = (n, at) => { let b = ""; for (let i = 0; i < n; i++) b += (i === 0 || T.w[at(i)] !== T.w[at(i - 1)] ? 1 : 0) + (par[T.s[at(i)]] ? 2 : 0); return b + "1"; };
      I.al.push({ x: x, r: r, c: M.t, w: w, tag: tag || "", p: T.p[T.p.length - 1] > 0, br: cut(r.length, (i) => i), bc: cut(M.t.length, (i) => M.a[i]) });
      [[I.R, r], [I.C, M.t]].forEach((q) => { if (!q[0].has(q[1])) q[0].set(q[1], []); q[0].get(q[1]).push(k); });
    };
    // 품목: 시트 이름 · 화면 이름 · 묶인 이름 · 예전 이름(itemCfg.as) · 레시피 재료 이름(map.ing)
    const itm = new Map(), cfg = k2Obj_(E, "itemCfg"), map = k2Obj_(E, "map"), ing = map.ing || {};
    items.forEach((i) => { const x = ent("item", i.name, i.dn || i.name, i, { hid: i.hid ? 1 : 0 }); itm.set(i.name, x); if (!itm.has(i.key)) itm.set(i.key, x); [i.name, i.dn].concat(i.names).forEach((n) => { if (n) k2NmForms_(n).forEach((f) => add(x, f[0], f[1])); }); if (/주류/.test(i.vendor) && !/[가-힣]/.test(i.name.replace(/\([^)]*\)/g, ""))) add(x, "와인", 0.82, "별명"); }); // 주류 업체의 영어 이름 품목은 '와인'이라고도 부른다
    Object.keys(cfg).forEach((n) => { const to = cfg[n] && cfg[n].as; if (to && itm.has(to) && !itm.has(n)) k2NmForms_(n).forEach((f) => add(itm.get(to), f[0], Math.min(f[1], 0.95), "별명")); });
    Object.keys(ing).forEach((n) => { const t = String(ing[n] || "").replace(/^item:/, ""), b = n.replace(/\([^)]*\)/g, " ").trim(); if (!itm.has(t) || /이름\s*없음/.test(n)) return; add(itm.get(t), n, 0.97, "별명"); if (b !== n && !(b in ing)) add(itm.get(t), b, 0.95, "별명"); });
    // 레시피: 영어 이름 · 짧은 이름 · 한글 이름들(프랩 시트 · 재료 연결 · POS 연결) · 번호
    recs.forEach((r) => {
      const x = ent(r.kind, r.name, r.ko || r.short || r.name, r), u = r.name.split("_")[0], c = r.code.replace(/\s+/g, "").replace(/^시즌-?0?/, "시즌-");
      [r.name, r.short, r.ko].concat(r.kos.filter((n) => !K2_NM_NOTMENU.test(n))).forEach((n) => { if (n) { add(x, n, 1); add(x, n.replace(/\([^)]*\)?/g, " "), 0.98); } });
      if (u !== r.name && /\S\s+\S/.test(u.trim())) add(x, u, 0.97); // 'Mocha Pizza_Roma' → 'Mocha Pizza'
      if (/\d/.test(c)) { if (!I.rc.has(c)) I.rc.set(c, []); I.rc.get(c).push(x); }
    });
    // 주문 기록에만 있는 이름: 코드가 같으면 그 품목의 다른 이름, 품목표에 없으면 이름만 아는 품목(ext)
    const ven = new Map(), vend = (v, own) => { if (v && !ven.has(v)) ven.set(v, own); }; items.forEach((i) => vend(i.vendor, 1)); Object.keys(k2Obj_(E, "vendorCfg")).forEach((v) => vend(v, 1));
    mo.forEach((k) => k2Rows_(E, k).forEach((r) => {
      vend(r.v, 0); if (!r.name) return; const n = String(r.name), c = String(r.code || ""), it = I.code.get(c);
      if (!it && c) I.code.set(c, { key: n, name: n, dn: k2Short0_(n), code: c, codes: [c], names: [n], vendor: r.v || "", vn: k2Vn_(r.v), unit: r.unit || "", spec: "", per: 0, price: 0, foh: false, hid: false, plain: true, ext: 1 });
      const o = I.code.get(c); if (o) { const x = o.ext ? ent("item", o.name, o.dn, o) : itm.get(o.name); k2NmForms_(n).forEach((f) => add(x, f[0], f[1])); }
    }));
    // POS 메뉴: 꼬리표만 다른 이름은 한 메뉴로 묶고 names 에 모두 남긴다
    const mn = new Map(), free = [], pos = (m) => {
      const b = k2NmPos_(m); if (!b || K2_NM_NOTMENU.test(b) || /^\[쿠폰\]/.test(m)) return;
      const f = b.replace(/\([^)]*\)/g, " "), key = k2N_(f) || k2N_(b); if (!mn.has(key)) { if (/이용권\s*$/.test(m)) { free.push(m); return; } mn.set(key, ent("menu", b, b, b, { names: [] })); }
      const x = mn.get(key), e = I.ents[x]; if (e.names.indexOf(m) < 0) { e.names.push(m); add(x, b, 1); add(x, f, 0.98); }
    };
    md.concat("menuNow").reverse().forEach((k) => k2Rows_(E, k).forEach((r) => pos(String(r.m || "")))); free.splice(0).forEach(pos); // '○○ 무료 이용권'은 ○○ 메뉴가 있을 때만 그 메뉴의 이름
    // 품목 이름 뒤에 '생맥주 · 글라스'만 붙은 메뉴 이름은 그 품목의 별명이기도 하다: 품목 '달빛(생)' ↔ 메뉴 '달빛 생맥주'
    const drink = Array.from(mn.keys()).map((k) => /^(.{2,}?)(?:생맥주|병맥주|맥주|글라스|잔|병|캔)$/.exec(k)).filter(Boolean); itm.forEach((x) => { const d = k2N_(I.ents[x].name); drink.forEach((g) => { if (g[1] === d) add(x, g[0], 0.95, "별명"); }); });
    // 업체: 온 이름 · 짧은 이름 · 앞 두 글자(품목표에 있는 업체만, 흔한 말이면 뺌)
    ven.forEach((own, v) => { const x = ent("vendor", v, v, v), s = k2Vn_(v), h = k2N_(s).slice(0, 2); [v, v.replace(/\([^)]*\)/g, ""), s].forEach((n) => add(x, n, 1)); if (own && k2N_(s).length >= 4 && !K2_NM_STOP.has(h) && !K2_NM_WEAK.has(h) && !K2_NM_STEM.test(h)) add(x, h, 0.95); });
    // 고기 부위. '고기'라고만 하면 부위 모두와 그 품목들
    const cuts = (typeof k2MeatNames_ === "function" && k2MeatNames_(E)) || ["등심", "안심", "채끝", "우대갈비", "부채살"];
    cuts.forEach((c) => { const x = ent("meat", c, c, c), own = (I.R.get(k2N_(c)) || []).map((k) => I.al[k].x).filter((y) => I.ents[y].kind === "item" && !I.ents[y].hid); add(x, c, 1); ["고기", "육류", "스테이크고기"].forEach((g) => [x].concat(own).forEach((y) => add(y, g, 0.95, "별명"))); });
    // 매장이 가르친 별명: 'A = B' · 'A는 B(야)'. B 가 표의 이름과 같거나 한 이름에만 들어 있을 때. '소스는 …' 같은 흔한 음식 말은 '='로 또렷이 적은 것만
    (E.mem || []).forEach((m) => String((m && m.t) || "").split(/[\n.;]/).forEach((l) => {
      const g = /^\s*['"‘“]?(.{1,20}?)['"’”]?\s*(=|→|(?:은|는|(?:이)?라고 하면|(?:이)?란)\s)\s*['"‘“]?(.{2,40}?)['"’”]?\s*(?:이야|야|임|이다|입니다|예요|이에요|을 말함|를 말함|말하는 거야|말하는 거)?\s*$/.exec(l); if (!g) return;
      const a = k2NmText_(g[1]).t, b = k2NmText_(g[3]).t; if (!a || !b || a === b || K2_NM_STOP.has(a) || K2_NM_STEM.test(a) || (/^[은는]/.test(g[2]) && (I.R.has(a) || K2_NM_VOC.has(k2NmRep_(a)) || K2_NM_WEAK.has(a)))) return;
      let ks = I.R.get(b) || []; if (!ks.length && b.length >= 3 && /[가-힣a-z]{3}/.test(b)) { ks = I.al.map((z, k) => (z.w > 0.85 && z.r.indexOf(b) >= 0 && b.length * 2 >= z.r.length ? k : -1)).filter((k) => k >= 0); if (new Set(ks.map((k) => I.al[k].x)).size !== 1) return; }
      Array.from(new Set(ks.map((k) => I.al[k].x))).forEach((x) => { seen.delete(x + "|" + a); add(x, g[1], 1, "가르침"); });
    }));
    I.rl = Array.from(new Set(I.al.map((a) => a.r.length))).sort((a, b) => b - a); I.cl = Array.from(new Set(I.al.map((a) => a.c.length))).sort((a, b) => b - a);
    // 이름의 일부 찾기: 모든 이름(뜻까지 고른 꼴도)을 이은 긴 글에서 indexOf
    I.big = "\n"; I.bb = "1"; I.at = []; I.ln = []; I.ax = []; I.ab = []; I.al.forEach((a, k) => { [[a.r, a.br], [a.c, a.bc]].forEach((q, i) => { if (i && a.c === a.r) return; I.at.push(I.big.length); I.ln.push(q[0].length); I.ax.push(k); I.ab.push(q[1]); I.big += q[0] + "\n"; I.bb += q[1]; }); });
    I.bg = new Set(); for (let i = 0; i + 1 < I.big.length; i++) I.bg.add(I.big.substr(i, 2)); // 두 글자 조각 모두: 여기 없는 조각이 든 말은 찾아볼 것도 없음
    // 오타 찾기: 이름을 (허용 오타 + 1) 조각으로 자르면 적어도 한 조각은 글에 그대로 있다. 그 조각이 있는 이름만 거리를 잰다
    I.pc = new Map(); I.nl = new Map(); const pl = new Set(); // nl: 자모 길이 → 이름들(가까운 이름 찾기용)
    I.al.forEach((a, k) => {
      a.j = k2Jamo_(a.r); const L = a.j.length; if (a.w > 0.85 && a.r.length > 1) { if (!I.nl.has(L)) I.nl.set(L, []); I.nl.get(L).push(a); } a.k = /^[0-9a-z]+$/.test(a.r) ? (L < 5 ? 0 : L <= 9 ? 1 : L <= 18 ? 2 : 3) : a.r.length < 3 ? 0 : L <= 13 ? 1 : L <= 22 ? 2 : 3; if (!a.k) return;
      for (let i = 0; i <= a.k; i++) { const s = Math.floor(L * i / (a.k + 1)), g = a.j.slice(s, Math.floor(L * (i + 1) / (a.k + 1))); pl.add(g.length); if (!I.pc.has(g)) I.pc.set(g, []); I.pc.get(g).push([k, s]); }
    });
    I.pl = Array.from(pl); return I;
  });
}

// ---------- 찾기 ----------
const k2NmCls_ = (c) => (c >= "0" && c <= "9" ? 0 : c >= "a" && c <= "z" ? 1 : 2); // 숫자 · 영문 · 한글
// 남은 글이 조사·말끝뿐인가: "이랑" · "은요" · "인데"
function k2NmJosa_(r) { let x = r, p; do { p = x; x = x.replace(K2_JOSA, ""); } while (x && x !== p); return !x; }
// 글 하나를 보는 바탕 X: 낱말 경계(b0·b1), 이름이 시작할 수 있는 자리(st), 끝나도 되는 자리(good), 맞은 것 모으기(put → c)
function k2NmView_(I, text) {
  const T = k2NmText_(text), t = T.t, N = t.length, b0 = [], b1 = [], st = [], memo = {}, X = { I: I, T: T, M: k2NmMean_(T), t: t, N: N, b0: b0, b1: b1, st: st, c: [], W: [], src: String(text == null ? "" : text).normalize("NFC") };
  for (let i = 0; i < N; i++) b0.push(i && T.w[i] === T.w[i - 1] ? b0[i - 1] : i);
  for (let i = N - 1; i >= 0; i--) b1[i] = i < N - 1 && T.w[i] === T.w[i + 1] ? b1[i + 1] : i + 1;
  for (let i = 0; i < N; i++) st.push(b0[i] === i || k2NmCls_(t[i - 1]) !== k2NmCls_(t[i]) || K2_NM_PRE.test(t.slice(b0[i], i)));
  X.end = (j) => j >= N || b0[j] === j;
  X.tail = (j) => X.end(j) || k2NmCls_(t[j]) !== k2NmCls_(t[j - 1]) || k2NmJosa_(t.slice(j, b1[j])) || K2_NM_SUF.test(t.slice(j, b1[j]));
  X.name = (j) => { if (j >= N) return false; if (!(j in memo)) { memo[j] = false; memo[j] = I.rl.some((L) => L >= 2 && j + L <= N && I.R.has(t.substr(j, L)) && (X.tail(j + L) || X.name(j + L))); } return memo[j]; };
  X.good = (j) => X.tail(j) || X.name(j);
  // 이름과 똑같이 생긴 보통 말인가. '안심하고 등심'처럼 뒤에 다른 이름이 오면 '~하고'는 '~랑'의 뜻
  X.homo = (w, i, j) => { const h = Object.prototype.hasOwnProperty.call(K2_NM_HOMO, w) && K2_NM_HOMO[w], after = t.slice(j, j + 5); return !!h && !!((h[0] && h[0].test(t.slice(Math.max(0, i - 3), i))) || (h[1] && h[1].test(after) && !(/^하고/.test(after) && X.name(j + 2)))); };
  X.put = (k, sc, how, i, j, more) => { const a = I.al[k]; X.c.push(Object.assign({ x: a.x, k: k, sc: sc - (I.ents[a.x].hid ? 4 : 0), how: how, i: i, j: j }, more)); };
  return X;
}
// ① 같은 이름 ② 뜻이 같은 말. 짧은 이름일수록 앞뒤를 까다롭게 본다
function k2NmSame_(X) {
  const I = X.I, T = X.T, M = X.M, t = X.t, st = X.st;
  const walk = (s, lens, map, at, to, mean) => {
    for (let p = 0; p < s.length; p++) {
      const i = at(p); if (mean && p && at(p - 1) === i) continue; // 바꾼 말 한가운데서는 시작하지 않음
      for (let q = 0; q < lens.length; q++) {
        const n = lens[q]; if (p + n > s.length || (n < 5 && !st[i])) continue; const ks = map.get(s.substr(p, n)); if (!ks) continue;
        const j = to(p + n - 1); if (mean && p + n < s.length && to(p + n) === j) continue;
        const w = t.slice(i, j), L = Math.min(n, j - i), one = T.w[i] === T.w[j - 1], good = X.good(j), same = T.p[i] === T.p[j - 1];
        if (/^[0-9a-z]+$/.test(w) ? X.b0[i] !== i || !(X.end(j) || k2NmCls_(t[j]) === 2) : L < 3 ? !(one && st[i] && good && (L > 1 || X.b0[i] === i)) : !good && L < 4 && !one) continue;
        if (L < 3 && X.homo(w, i, j)) continue;
        ks.forEach((k) => { const a = I.al[k]; if ((a.w <= 0.85 && !one) || (!same && !a.p) || (mean && a.r === w)) return; X.put(k, (mean ? 95 : 100) * a.w - (good ? 0 : 8) - (st[i] ? 0 : 4), mean || a.tag ? "별명" : "같음", i, j, { weak: a.w <= 0.95 || a.tag === "별명" }); if (!mean) st[j] = true; });
      }
    }
  };
  walk(t, I.rl, I.R, (p) => p, (p) => p + 1, false); walk(M.t, I.cl, I.C, (p) => M.a[p], (p) => M.b[p], true);
}
// ③ 번호: 레시피 2-14 · 시즌-3(레시피에 있는 번호만. '3-4개' · '12-25일'은 아님) · 품목코드
function k2NmCode_(X) {
  const I = X.I, src = X.src, raw = (p) => { let k = 0; while (k < X.N && X.T.e[k] <= p) k++; return k; }, put = (x, sc, m) => X.c.push({ x: x, k: -1, sc: sc, how: "번호", i: raw(m.index), j: raw(m.index + m[0].length) });
  const re = /(?:시즌|season)\s*-?\s*(\d{1,2})(?!\d)|(\d{1,2})\s*[-–‐]\s*(\d{1,2})(?![\d-]|\s*(?:시|분|개|일|월|명|인|장|팩|박스|봉|통|병|키로|kg|g\b|그램|그람|%|퍼|만|천|원|배|주|층|호|잔|판|타임|오더|도\b))/gi, ask = /레시피|프렙|프랩|라인|prep|line|recipe|계량|배합|배치|재료|만드|만들|수율|들어가|그램|그람|타임|\d\s*번(?!째)/i.test(src), date = !ask && /매출|입고|발주|재고|손님|예약|휴무|배송|도착|까지|부터/.test(src); let m; // date: '1-2 입고'의 1-2 는 날짜
  while (!date && (m = re.exec(src))) {
    if (m[2] && /[\d.\/:-]/.test(src[m.index - 1] || "")) continue;
    const near = src.slice(Math.max(0, m.index - 8), m.index + m[0].length + 6), kd = /프렙|프랩|prep/i.test(near) ? "prep" : /라인|line/i.test(near) ? "line" : "", sc = ask || src.trim().length <= m[0].length + 4 ? 97 : 72, at = m;
    (I.rc.get(m[1] ? "시즌-" + Number(m[1]) : Number(m[2]) + "-" + Number(m[3])) || []).forEach((x) => { if (!kd || I.ents[x].kind === kd) put(x, sc, at); });
  }
  const rc = /\d{6,}/g; while ((m = rc.exec(src))) { const it = I.code.get(m[0]); if (it) put(I.byId.get("item:" + it.name), 100, m); }
}
// 이름 a(자모)와 글 t 의 p 자리부터를 견준 거리: 글자 끝(end 에 있는 자리)에서만 끝내고, 거리가 같으면 낱말이 끝나는 쪽(fin). [거리, 끝 자리] · k 를 넘으면 거리 k+1
function k2NmPre_(a, t, p, k, end, fin) {
  const m = a.length, n = Math.min(t.length - p, m + k); let prev = [], bd = k + 1, bj = p; for (let i = 0; i <= m; i++) prev.push(i);
  for (let j = 1; j <= n; j++) {
    const cur = [j], c = t[p + j - 1]; let lo = j;
    for (let i = 1; i <= m; i++) { const v = Math.min(prev[i] + 1, cur[i - 1] + 1, prev[i - 1] + (a[i - 1] === c ? 0 : 1)); cur.push(v); if (v < lo) lo = v; }
    if (end[p + j] && (cur[m] < bd || (cur[m] === bd && fin[p + j] && !fin[bj]))) { bd = cur[m]; bj = p + j; }
    if (lo > k) break; prev = cur;
  }
  return [bd, bj];
}
// ④ 오타: 이름 조각 하나가 글에 그대로 있는 곳만 자모 거리를 잰다
function k2NmTypo_(X) {
  const I = X.I, T = X.T, t = X.t, end = {}, fin = {}, from = new Map(), done = new Set(); let J = "";
  for (let i = 0; i < X.N; i++) { if (X.st[i]) from.set(J.length, i); J += k2Jamo_(t[i]); end[J.length] = i + 1; fin[J.length] = X.end(i + 1); }
  for (let p = 0; p < J.length; p++) for (let q = 0; q < I.pl.length; q++) {
    const ls = p + I.pl[q] <= J.length && I.pc.get(J.substr(p, I.pl[q])); if (!ls) continue;
    for (let z = 0; z < ls.length; z++) {
      const k = ls[z][0], a = I.al[k];
      for (let d = -a.k; d <= a.k; d++) {
        const s0 = p - ls[z][1] + d, i = from.get(s0); if (i === undefined || done.has(k * 8192 + i)) continue; done.add(k * 8192 + i);
        const r = k2NmPre_(a.j, J, s0, a.k, end, fin), j = end[r[1]]; if (r[0] > a.k || !r[0] || !j) continue;
        const w = t.slice(i, j), good = X.good(j), one = T.w[i] === T.w[j - 1]; if ((T.p[i] !== T.p[j - 1] && !a.p) || (a.w <= 0.85 && !one)) continue;
        if (one && (K2_NM_WEAK.has(w) || K2_NM_STOP.has(w))) continue; // '사이드'는 '사이다'의 오타가 아님
        if (/^[0-9a-z]+$/.test(a.r) ? X.b0[i] !== i || !X.end(j) : a.r.length < 4 ? !good || !one || w.length !== a.r.length || K2_NM_STEM.test(w) : !good && (!one || a.r.length < 6)) continue;
        X.put(k, (60 + 35 * (1 - r[0] / a.j.length)) * a.w - (good ? 0 : 6), "오타", i, j);
      }
    }
  }
}
// 글의 낱말마다 { i, j: 자리, n:[볼 길이: 그대로 → 조사 뗀 것 → 붙은 말(재고·몇개) 앞까지], p: 토막, stop: 이름 아님, weak: 혼자서는 이름 아님 }
function k2NmWords_(X) {
  const t = X.t, I = X.I;
  for (let b = 0; b < X.N; b = X.b1[b]) {
    const j = X.b1[b], g = I.R.has(t.slice(b, j)) ? null : K2_NM_LEAD.exec(t.slice(b, j)), i = g ? b + g[0].length : b, w = t.slice(i, j), n = [w.length], add = (k) => { if ((k >= 2 || (k === 1 && K2_NM_ONE.has(w[0]))) && n.indexOf(k) < 0) n.push(k); };
    let y = k2Josa_(w); add(y.length); y = k2Josa_(y); add(y.length); if (w.length === 2 && k2NmJosa_(w[1])) add(1); if (/^[sml]사이즈/.test(w)) n.unshift(1);
    for (let k = 1; k < w.length; k++) if (K2_NM_SUF.test(w.slice(k))) { add(k); break; }
    // 이름 속에 그대로 있는 네 글자 넘는 말은 흔한 말로 시작해도('새벽양상추') 이름으로 본다
    const f = n.map((k) => w.slice(0, k)), rep = f.map(k2NmRep_), known = w.length > 3 && I.big.indexOf(w) >= 0, any = (S) => f.map((x, g) => S.has(x) || S.has(rep[g]));
    const stop = (/^\d+[a-z가-힣]{0,2}$/.test(w) && !(/^(?!19|20)\d{4}$/.test(w) && I.big.indexOf("\n" + w) >= 0)) || X.homo(w.slice(0, 2), i, i + 2) || /^.{2,}(?:한테|에게)/.test(w) || (!known && (K2_NM_STEM.test(w) || any(K2_NM_STOP).some(Boolean) || rep.indexOf("레시피") >= 0));
    const bit = w.length < 2 && !K2_NM_ONE.has(w); // '본' · '벨' 같은 한 글자는 이어 적은 이름 안에서만
    // num: 앞 이름에 이어진 크기('가온랩 40'). 뒤에 세는 말이 오면 개수라서 아님 · size: 'M 사이즈 장갑'처럼 건너뛰어도 되는 말
    const num = /^\d+(?:cm|mm|k?g|ml|l|oz|인치|인)?$/.test(w) && !/^(?:개|박스|팩|봉|통|병|장|판|롤|매|인|명|k?g|키로|그램|만|천|원|일|월|시|분|퍼)/.test(t.slice(j, j + 3));
    const wk = any(K2_NM_WEAK).map((x) => bit || x); // 볼 길이마다 꾸밈말인가
    X.W.push({ i: i, j: j, n: n, p: X.T.p[i], stop: stop, num: num, size: /^사이즈/.test(w), set: f.some((x) => K2_NM_SET.has(x)), bit: bit, sz: /^[sml]$/.test(w[0]) && n[0] === 1, wk: wk, weak: wk[wk.length - 1] });
  }
}
// ⑤ 이름의 일부: 낱말(과 이어진 낱말)이 이름 안에 있는가
function k2NmPart_(X) {
  const I = X.I, M = X.M, W = X.W, t = X.t, ma = {}, mb = {}, seen = new Map(), long = W.length > 40, found = [];
  for (let p = M.t.length - 1; p >= 0; p--) ma[M.a[p]] = p; for (let p = 0; p < M.t.length; p++) mb[M.b[p]] = p + 1;
  const mean = (i, j) => (i in ma && j in mb ? M.t.slice(ma[i], mb[j]) : ""); // 그 자리의 뜻까지 고른 글
  const look = (f) => {
    if (!f) return []; let o = seen.get(f); if (o) return o; o = []; for (let i = 0; i + 1 < f.length; i++) if (!I.bg.has(f.substr(i, 2))) { seen.set(f, o); return o; }
    for (let p = I.big.indexOf(f); p >= 0; p = I.big.indexOf(f, p + 1)) { let lo = 0, hi = I.at.length - 1; while (lo < hi) { const md = (lo + hi + 1) >> 1; if (I.at[md] <= p) lo = md; else hi = md - 1; } o.push([lo, p - I.at[lo]]); }
    seen.set(f, o); return o;
  };
  const kd = (e) => I.ents[I.al[I.ax[e]].x].kind;
  // 두 글자 말은 이름의 첫머리 · 띄어 쓴 이름의 온 낱말 · 음식 낱말(끝말 '장갑'은 되고 '오렌지' 끝의 '렌지'는 안 됨) · 업체 이름의 끝말일 때만. 괄호 속 두 글자(상표 · 제로)는 다른 말과 함께일 때만(2), '(손세제)'처럼 끝말이 음식 낱말이면 혼자도. 영어는 낱말 첫머리만
  const az = (f, e, o) => I.ab[e][o] % 2 === 1 && (f.length > 4 || !/[a-z0-9]/.test(I.big[I.at[e] + o + f.length])) && (f.length > 2 || o === 0);
  const fit = (f, e, o) => {
    const n = I.ln[e], b = I.ab[e]; if (f.length < 3 && (I.al[I.ax[e]].w <= 0.85 || (K2_NM_INSIDE[f] && K2_NM_INSIDE[f].test(I.big.substr(I.at[e] + o + 2, 3))))) return 0; if (/^[a-z0-9]+$/.test(f)) return f.length === 1 ? /[sml]/.test(f) && n > 3 && o + 1 === n && (b[o] === "1" || /[가-힣]/.test(I.big[I.at[e] + o - 1])) : az(f, e, o);
    return f.length < 3 && b[o] > 1 && !(o + f.length === n && K2_NM_VOC.has(f)) ? 2 : f.length >= 3 || o === 0 || (b[o] === "1" && b[o + f.length] === "1") || K2_NM_VOC.has(f) || (o + f.length === n && (f.length < 2 || K2_NM_WEAK.has(f) || kd(e) === "vendor")) ? 1 : 0;
  };
  const hits = (raw, mn, one) => { const o = new Map(); [raw, mn].forEach((f, q) => { if (f && !(q && f === raw)) look(f).forEach((h) => {
    const p = o.get(h[0]); if ((p && !p.inner) || (/\d$/.test(f) && /\d/.test(I.big[I.at[h[0]] + h[1] + f.length]))) return;
    const z = Number(one ? fit(f, h[0], h[1]) : !/^[a-z0-9]+$/.test(f) || az(f, h[0], h[1])); if (z && (!p || z === 1)) o.set(h[0], { o: h[1], n: f.length, lit: !q, inner: z === 2 });
  }); }); return o; };
  const wt = (e) => { const a = I.al[I.ax[e]]; return a.tag === "별명" ? 0.88 : Math.max(a.w, 0.95); };
  const put = (e, sc, i, j, cov, how, soft, pair) => X.put(I.ax[e], sc * wt(e), how || "일부", i, j, { cov: cov || 0, soft: soft, pair: pair });
  const whole = (h, e, i, j, how, minus) => { const L = I.ln[e]; if (h.n < L && !h.inner) put(e, 60 + 30 * h.n / L + (h.o === 0 || h.o + h.n === L ? 4 : 0) + (h.lit ? 2 : 0) - (minus || 0), i, j, h.n / L, how); };
  for (let u = 0; u < W.length; u++) {
    const a = W[u]; found.push(new Map()); if (a.stop) continue;
    for (let v = u; v < W.length && (!W[v].stop || (W[v].num && v > u)) && W[v].p === a.p; v++) {
      const b = W[v];
      for (let g = 0; g < b.n.length; g++) {
        // 조사를 떼고 남은 두 글자가 낱말이 아니면 오타부터 봄: '토마도'는 '토마 + 도'가 아니라 토마토
        if (v === u + 1 && a.bit && b.bit) break; const j = b.i + b.n[g], h = hits(t.slice(a.i, j), mean(a.i, j), u === v); if (!h.size || (u === v && g && b.n[g] === 2 && b.n[0] === 3 && !k2NmKnow_(t.slice(a.i, j)) && k2NmFix_(I, t.slice(a.i, a.i + 3)).length)) continue; if (u === v && (!a.bit || a.sz || K2_NM_WEAK.has(t[a.i]))) { found[u] = h; a.e = j; a.weak = a.wk[g]; }
        if (!(long && j - a.i < 3)) h.forEach((x, e) => { if (u < v || !a.weak || (a.set && kd(e) === "menu")) whole(x, e, a.i, j); }); break;
      }
      if (!look(t.slice(a.i, b.j)).length && !look(mean(a.i, b.j)).length) break; // 여기까지가 어느 이름에도 없으면 더 이어도 없음
    }
  }
  // 붙여 쓴 '당근소스'는 이름 속 두 자리(more)에 나뉘어 맞기도 한다
  const clash = (x, y) => [x, x.more].some((p) => p && [y, y.more].some((q) => q && p.o < q.o + q.n && q.o < p.o + p.n)), size = (x) => (x ? x.n + (x.more ? x.more.n : 0) : 0);
  const has = X.c.slice(), sense = (x) => k2NmMean_(k2NmText_(x)).t;
  W.forEach((a, u) => {
    if (a.stop || long) return; const no = new Set(K2_NM_KINDS), n0 = X.c.length; let w = "", lit = found[u].size > 0; found[u].forEach((x, e) => no.delete(kd(e))); // no: 아직 못 찾은 종류 · lit: 글자 그대로 있는 말
    has.forEach((h) => { if (h.sc >= 78 && h.i < a.j && a.i < h.j) { no.delete(I.ents[h.x].kind); if (h.how !== "오타") lit = true; } }); if (!no.size) return;
    // 붙여 쓴 '당근스프' → 당근 + 스프 가 한 이름에 있는가(차례가 바뀌어도). mz: 뜻까지 고른 글 · mf(i, j): 그 조각의 뜻
    const cut = (z0, mz, mf, q, typo) => [z0, mz].forEach((z, y0) => { if (y0 && (!z || z === z0)) return; for (let s = 1; s < z.length; s++) {
      const l = z.slice(0, s), r = z.slice(s); if ((l.length < 2 && !K2_NM_ONE.has(l)) || (r.length < 2 && !K2_NM_ONE.has(r)) || K2_NM_STEM.test(r)) continue;
      const A = hits(l, y0 ? "" : mf(0, s), true); if (!A.size) continue; const B = hits(r, y0 ? "" : mf(s, z.length), true);
      A.forEach((x, e) => { const y = B.get(e); if (!y || !no.has(kd(e)) || clash(x, y)) return; if (!typo && !found[u].has(e)) found[u].set(e, { o: x.o, n: x.n, more: y }); put(e, 60 + 30 * Math.min(1, (x.n + y.n) / I.ln[e]) - (y.o < x.o ? 3 : 0) - (typo ? 8 : 0), a.i, q, 0, typo && "오타"); });
    } });
    const form = (g) => { const z = t.slice(a.i, a.i + a.n[g]); return /^(?=.*[가-힣]{2})[0-9a-z가-힣]{3,12}$/.test(z) ? z : ""; };
    for (let g = 0; g < a.n.length && X.c.length === n0; g++) if (form(g)) { w = form(g); cut(w, mean(a.i, a.i + w.length), (i, j) => mean(a.i + i, a.i + j), a.i + w.length); } // 조사를 뗀 꼴은 그대로 볼 때 없으면
    if (!w || lit || X.c.length > n0 || a.n.some((n) => k2NmKnow_(t.slice(a.i, a.i + n)))) return; // 아는 낱말('토스트')은 이름에 없을 뿐 오타가 아님
    // 오타로 보고 고쳐서 다시: 모짜랠라 → 모짜렐라 · 덕갈비 → 떡갈비. 붙여 쓴 말은 한쪽만 틀렸을 때도: 달빚피자 → 달빛피자
    const redo = (l, n) => { const ok = new Map(); l.forEach((v) => { hits(v, sense(v), true).forEach((x, e) => { if (!ok.has(e)) ok.set(e, x); }); cut(v, sense(v), (i, j) => sense(v.slice(i, j)), a.i + n, 1); }); ok.forEach((x, e) => whole(x, e, a.i, a.i + n, "오타", 8)); if (ok.size) { found[u] = ok; a.e = a.i + n; } return X.c.length > n0; };
    for (let g = 0; g < a.n.length; g++) if (form(g) && redo(k2NmFix_(I, form(g)), a.n[g])) return;
    for (let s = 2; s < w.length - 1; s++) { const l = w.slice(0, s), r = w.slice(s), L = k2NmKnow_(l), R = k2NmKnow_(r); if (L !== R && (L ? r : l).length > 2 && redo(k2NmFix_(I, L ? r : l).map((z) => (L ? l + z : z + r)), w.length)) return; }
    // 그래도 없으면 끝에 붙은 꾸밈말을 떼고: '체다슬라이스'는 '체다 슬라이스'처럼 체다
    for (let k = 2; k < w.length - 1; k++) if (K2_NM_WEAK.has(K2_NM_SAME.get(w.slice(k)) || w.slice(k))) { const h = hits(w.slice(0, k), mean(a.i, a.i + k), true); if (h.size) { found[u] = h; h.forEach((x, e) => whole(x, e, a.i, a.i + k)); } return; }
  });
  // 띄엄띄엄 맞는 말: '호박 스프' → 호박달빛스프. 이웃한 두세 낱말이 한 이름에 들면(차례가 바뀌어도). soft = 또렷한 낱말이 하나뿐('부채살 해동')
  const solid = (w) => (!w.weak || w.sz ? 1 : 0);
  for (let u = 0; u < W.length; u++) for (let v = u + 1; !W[u].stop && v < W.length && v <= u + 2 && W[v].p === W[u].p; v++) {
    const a = W[u], b = W[v], md = v === u + 2 ? W[u + 1] : null; if (b.stop) { if (b.size) continue; break; }
    if (!(solid(a) + solid(b)) || (long && t.slice(a.i, b.j).length < 5)) continue;
    found[u].forEach((x, e) => {
      const y = found[v].get(e); if (!y || clash(x, y)) return; const z = md ? found[u + 1].get(e) : null, n = size(x) + size(y) + size(z), L = I.ln[e];
      if (n <= L) put(e, 66 + 30 * n / L - (y.o < x.o ? 3 : 0) - (md && !z && !md.size ? 6 : 0), a.i, b.e || b.j, 0, "", solid(a) + solid(b) + (z ? solid(md) : 0) < 2, true);
    });
  }
}
// 혼자 뜻이 있는 낱말인가(음식 · 비품 · 꾸밈말)
const k2NmKnow_ = (w) => K2_NM_VOC.has(w) || (w.length > 1 && K2_NM_WEAK.has(w));
// 자모 하나 다른 두 말이 잘못 누르기 쉬운 차이인가(자모가 빠지거나 더해진 것도)
const k2NmSlip_ = (a, b) => { let q = 0; while (a[q] === b[q]) q++; return a.length !== b.length || K2_NM_SLIP.some((z) => z.indexOf(a[q]) >= 0 && z.indexOf(b[q]) >= 0); };
// 오타 난 짧은 이름 고치기: '덕갈비' → [떡갈비]. 모든 이름과 낱말표를 이은 글에서 자모 거리가 가장 가까운 글자들을 찾는다(여럿이면 모두).
// 보통 말이 이름 속 아무 글자에나 걸리지 않게: 세 글자는 글자 수가 같고 앞이나 뒤가 낱말의 경계인 것 가운데 음식 낱말이거나 잘못 누르기 쉬운 차이(K2_NM_SLIP)인 것만, 네 글자는 그 셋 가운데 하나면 됨
function k2NmFix_(I, w) {
  if (!I.fx) { const t = I.big + Array.from(K2_NM_VOC).join("\n") + "\n", at = [], js = [], jm = new Map(), l = []; let n = 0; for (let i = 0; i < t.length; i++) { let x = jm.get(t[i]); if (!x) { x = k2Jamo_(t[i]) || t[i]; jm.set(t[i], x); } at[n] = i + 1; js.push(n); n += x.length; l.push(x); } I.fx = { t: t, j: l.join(""), at: at, js: js, memo: new Map() }; } // at: 글자가 시작하는 자모 자리 → 글자 자리 + 1 · js: 글자 자리 → 자모 자리
  const B = I.fx, t = B.t; let out = B.memo.get(w); if (out) return out; out = [];
  const j = k2Jamo_(w), L = j.length, k = L < 13 ? 1 : 2, seen = new Set(); let best = k;
  const edge = (p) => t[p] === "\n" || t[p - 1] === "\n" || I.bb[p] % 2 === 1 || [2, 3, 4].some((n) => k2NmKnow_(t.substr(p, n)) || k2NmKnow_(t.slice(Math.max(0, p - n), p)));
  for (let g = 0; g <= k; g++) { const a = Math.floor(L * g / (k + 1)), p = j.slice(a, Math.floor(L * (g + 1) / (k + 1)));
    for (let x = B.j.indexOf(p); x >= 0; x = B.j.indexOf(p, x + 1)) for (let d = -k; d <= k; d++) {
      const s = x - a + d, i = B.at[s]; if (!i || seen.has(s)) continue; seen.add(s);
      const fin = {}; fin[B.js[i - 1 + w.length]] = 1; // 거리가 같으면 글자 수가 같은 쪽에서 끝냄: 받침이 빠진 '치포레'는 '치폴'이 아니라 치폴레
      const r = k2NmPre_(j, B.j, s, best, B.at, fin); if (!r[0] || r[0] > best) continue; const e = B.at[r[1]] - 1, v = t.slice(i - 1, e);
      if (v.indexOf("\n") >= 0 || Math.abs(v.length - w.length) > 1 || (w.length < 5 && r[0] === 1 && !K2_NM_VOC.has(v) && !(w.length === 4 && (edge(i - 1) || edge(e))) && !k2NmSlip_(k2Jamo_(v), j)) || (w.length < 4 && (v.length !== w.length || !(edge(i - 1) || edge(e))))) continue;
      if (r[0] < best) { best = r[0]; out = []; } if (out.indexOf(v) < 0) out.push(v);
    } }
  B.memo.set(w, out); return out;
}
// 글에서 맞는 이름 후보 모두(종류를 안 가림)
function k2NmScan_(I, text) { const X = k2NmView_(I, text); if (X.N) { k2NmSame_(X); k2NmCode_(X); k2NmTypo_(X); k2NmWords_(X); k2NmPart_(X); } return X; }
// 가까운 이름(답이 아니라 '혹시 이것?') 5개까지: 꾸밈말뿐이면(none) 그 말로 시작하거나 끝나는 이름, 그 밖에는 자모가 비슷한 이름(두 글자는 한 획까지, 길수록 조금 더)
function k2NmNear_(X, kinds) {
  const I = X.I, none = X.W.every((w) => w.stop || w.weak), best = new Map(), put = (x, d, w) => { if (kinds.indexOf(I.ents[x].kind) >= 0 && d > ((best.get(x) || {}).d || 0)) best.set(x, { d: d, w: w }); };
  X.W.filter((w) => !w.stop && !w.bit).slice(0, 8).forEach((w) => {
    const f = X.t.slice(w.i, w.i + w.n[w.n.length - 1]), j = k2Jamo_(f), k = Math.max(1, Math.floor(j.length * 0.3));
    if (w.weak) { if (none) I.al.forEach((a) => { if (a.w > 0.85 && a.tag !== "별명" && (a.r.indexOf(f) === 0 || a.r.slice(-f.length) === f)) put(a.x, 0.5 + 0.4 * f.length / a.r.length, w); }); return; }
    // 두 글자 말의 오타('홍함')는 답으로 내지 않고 여기서만 알린다: 이름에 든 음식 · 비품 낱말과 한 획 차이일 때
    if (f.length === 2 && !k2NmKnow_(f)) {
      if (!I.v2) I.v2 = Array.from(K2_NM_VOC).filter((v) => v.length === 2 && I.big.indexOf(v) >= 0).map((v) => [v, k2Jamo_(v)]);
      I.v2.forEach((v) => { if (Math.abs(v[1].length - j.length) > 1 || k2Ed_(v[1], j) !== 1 || !k2NmSlip_(v[1], j)) return; I.al.forEach((a) => { const o = a.w > 0.85 && a.tag !== "별명" ? a.r.indexOf(v[0]) : -1; if (o === 0 || (o > 0 && o + 2 === a.r.length)) put(a.x, 0.5 + 0.2 / a.r.length, w); }); });
    }
    if (j.length < 4 || f.length > 12) return;
    // 모르는 말이어도 끝말이 아는 낱말이면('주방세제' → 세제) 그 끝말을 쓰는 이름들. 너무 많으면(소스 · 치즈) 도움이 안 되어 뺌
    const t0 = [4, 3, 2].filter((n) => n < f.length - 1 && K2_NM_VOC.has(f.slice(-n))).map((n) => f.slice(-n))[0] || "", tl = K2_NM_SAME.get(t0) || t0, own = tl ? I.al.filter((a) => a.w > 0.85 && a.c.slice(-tl.length) === tl && kinds.indexOf(I.ents[a.x].kind) >= 0) : [];
    if (new Set(own.map((a) => a.x)).size <= 8) own.forEach((a) => put(a.x, 0.45 + 0.1 * tl.length / a.c.length, w));
    const two = new Set(), gap = f.length > 4 ? 12 : k; for (let i = 0; i + 1 < j.length; i++) two.add(j.substr(i, 2));
    for (let n = Math.max(2, j.length - gap); n <= j.length + gap; n++) (I.nl.get(n) || []).forEach((a) => {
      if (f.length === 2 && a.r.length !== 2) return; let c = 0; for (let i = 0; i + 1 < n; i++) if (two.has(a.j.substr(i, 2))) c++;
      const s = 2 * c / (n + j.length - 2); if (s < 0.3) return; const d = Math.abs(n - j.length) <= k ? k2Ed_(a.j, j) : k + 1, z = d <= k ? 1 - d / j.length : f.length > 4 ? s : 0; if (z >= 0.6) put(a.x, z, w);
    });
  });
  return Array.from(best.entries()).sort((a, b) => b[1].d - a[1].d).slice(0, 5).map((b) => ({ x: b[0], sc: Math.round(b[1].d * 60), how: "오타", i: b[1].w.i, j: b[1].w.j }));
}
// 이름 찾기. opt: { kinds: 이 종류만, max: 한 자리에서 종류마다 몇 개까지(기본 6), all: true 면 모두 }
//  → { hits, near, amb }. HIT 에 더한 것: of = 같은 자리·같은 종류로 맞은 이름 수(잘린 것까지), names = 한 메뉴로 묶인 POS 이름들
function k2Find_(E, text, opt) {
  const o = opt || {}, I = k2Idx_(E), kinds = Array.isArray(o.kinds) && o.kinds.length ? o.kinds : K2_NM_KINDS, max = o.all ? Infinity : o.max || 6;
  const X = k2Once_(E, "nmScan|" + text, () => k2NmScan_(I, text)), T = X.T, kd = (h) => I.ents[h.x].kind, len = (h) => h.j - h.i, over = (g, h) => g.i <= h.i && g.j >= h.j; // over: g 가 h 를 덮음
  let c = X.c.filter((h) => kinds.indexOf(kd(h)) >= 0);
  // 말하지 않은 갈래(펫 · 키즈 · 쁘띠)의 이름은 같은 말이 든 다른 이름이 있으면 뒤로: '구름 피자'는 구름 펫 피자보다 달빛 구름 피자
  const kn = {}, kin = (h) => (h.x in kn ? kn[h.x] : (kn[h.x] = (I.ents[h.x].name.match(K2_NM_KIN) || []).some((w) => X.t.indexOf(w) < 0)));
  c = c.map((h) => (h.how === "일부" && kin(h) && c.some((g) => kd(g) === kd(h) && over(g, h) && !kin(g)) ? Object.assign({}, h, { sc: h.sc - 10 }) : h));
  // 글자가 그대로 맞은 말은 오타가 아님
  const lit = c.filter((h) => h.how !== "오타" && h.cov !== 0 && len(h) >= 3); c = c.filter((h) => h.how !== "오타" || !lit.some((g) => over(g, h) || (g.k === h.k && g.how !== "일부" && over(h, g))));
  // 긴 이름이 맞은 자리 안의 짧은 이름은 버린다. 이름의 6할 넘게 이어 적은 긴 말('별빛 구름 피자')도 그렇게 보되, 다른 종류의 온 이름은 점수만 낮춘다. 별명 하나보다 그 말까지 든 두 낱말('소시지 달빛')이 먼저
  const hard = c.filter((h) => h.how !== "일부" && h.sc >= 78), most = c.filter((h) => h.how === "일부" && h.cov >= 0.6 && len(h) >= 5);
  c = c.filter((h) => !hard.some((g) => len(g) > len(h) && (over(g, h) || (h.how === "일부" && g.i < h.j && h.i < g.j))) && !most.some((g) => len(g) > len(h) && over(g, h) && (h.how === "일부" || kd(g) === kd(h))))
    .map((h) => (most.some((g) => len(g) > len(h) && over(g, h)) || (h.weak && c.some((g) => g.how === "일부" && g.pair && !g.soft && kd(g) === kd(h) && len(g) > len(h) && over(g, h))) ? Object.assign({}, h, { sc: h.sc - 20 }) : h));
  c = c.filter((h) => h.how !== "일부" || !c.some((g) => g.how === "일부" && !g.soft && kd(g) === kd(h) && len(g) > len(h) && over(g, h)));
  // 또렷한 낱말이 하나뿐인 쌍('호박 튀긴')은 다른 호박 이름을 지우지는 않되 그보다 앞에 둔다
  c = c.map((h) => (h.soft ? Object.assign({}, h, { sc: Math.max.apply(null, [h.sc].concat(c.filter((g) => g.how === "일부" && !g.soft && kd(g) === kd(h) && len(g) < len(h) && over(h, g)).map((g) => g.sc + 1))) }) : h));
  const gs = new Map(); c.forEach((h) => { const k = kd(h) + "|" + h.i + "|" + h.j; if (!gs.has(k)) gs.set(k, new Map()); const g = gs.get(k), p = g.get(h.x), sure = (z) => z.how !== "일부" && z.how !== "오타";
    g.set(h.x, p ? Object.assign({}, sure(p) !== sure(h) ? (sure(p) ? p : h) : h.sc > p.sc ? h : p, { sc: Math.max(p.sc, h.sc) }) : h); }); // 온 이름으로도 일부로도 맞았으면 온 이름으로 알린다
  const got = new Set(), hits = []; let amb = false;
  const lists = Array.from(gs.values()).map((g) => {
    const l = Array.from(g.values()).sort((a, b) => b.sc - a.sc || I.ents[a.x].name.length - I.ents[b.x].name.length), top = l[0]; if (top.how === "일부") return l;
    // 온 이름이 맞으면 그것만. 상표를 떼거나 재료 이름으로 이어진 것('수세미' → 달빛수세미)은 같은 말이 든 다른 이름도 남긴다
    let same = l.filter((h) => h.how !== "일부" && h.sc >= top.sc - 5);
    // 온 이름이 여럿에 똑같이 맞으면 앞뒤 말까지 맞는 쪽만: '검정 봉투' → 봉투(대)_검정 · 봉투(대)_흰색 가운데 검정
    if (same.length > 1) { const fit = same.filter((h) => X.c.some((g) => g.x === h.x && g.how === "일부" && len(g) > len(h) && over(g, h))); if (fit.length) same = fit; }
    if (!top.weak) return same;
    const more = l.filter((h) => h.how === "일부"); if (more.length) amb = true; return same.concat(more);
  });
  // 한 이름에만 있는 말('초롱이 치즈'의 초롱이)이 여러 이름에 든 말(치즈)보다 또렷하다
  lists.map((l) => (l.length === 1 && l[0].how === "일부" && lists.some((g) => g.length > 3 && kd(g[0]) === kd(l[0]) && g[0].how === "일부") ? [Object.assign({}, l[0], { sc: l[0].sc + 6 })] : l)).sort((a, b) => b[0].sc - a[0].sc || len(b[0]) - len(a[0]) || a[0].i - b[0].i).forEach((l) => {
    const n = l.filter((h) => !got.has(h.x)); n.slice(0, max).forEach((h) => got.add(h.x)); if (n.length > 1 && n[1].sc >= n[0].sc - 15) amb = true;
    n.slice(0, max).forEach((h) => hits.push(Object.assign({}, h, { of: n.length })));
  });
  const out = (h) => { const e = I.ents[h.x], r = { kind: e.kind, id: e.id, name: e.name, obj: e.obj, score: Math.round(Math.max(0, Math.min(100, h.sc))), how: h.how, s: T.s[h.i], e: T.e[h.j - 1] }; if (h.of) r.of = h.of; if (e.names) r.names = e.names; return r; };
  hits.sort((a, b) => b.sc - a.sc || len(b) - len(a) || a.i - b.i || K2_NM_KINDS.indexOf(kd(a)) - K2_NM_KINDS.indexOf(kd(b)));
  const near = !hits.length || hits[0].sc < 70 ? k2NmNear_(X, kinds).filter((h) => !hits.some((g) => g.x === h.x)) : [];
  return { hits: hits.map(out), near: near.map(out), amb: amb };
}
