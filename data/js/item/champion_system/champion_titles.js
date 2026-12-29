// Independent Ember champion achievements. Existing reputation, guild, GM and
// skill titles are never overwritten. Each family has its own decaying score.
const championTitleConfig = {
	enabled:true, minimumEra:"aos", selectionMenuEra:"sa", thresholds:[300,600,900], scoreCap:1800,
	dailyDecay:90, stagePoints:[1,2,3,4], bossPoints:100,
	families:{
		1:["Abyss","Abyss Scout","Abyss Vanguard","Abyss Vanquisher"],
		2:["Arachnid","Web Scout","Web Vanguard","Web Vanquisher"],
		3:["Cold Blood","Scale Scout","Scale Vanguard","Scale Vanquisher"],
		4:["Forest","Grove Scout","Grove Vanguard","Grove Vanquisher"],
		5:["Unholy Terror","Crypt Scout","Crypt Vanguard","Crypt Vanquisher"],
		6:["Vermin Horde","Horde Scout","Horde Vanguard","Horde Vanquisher"],
		7:["Dragon Turtle","Shell Scout","Shell Vanguard","Shell Vanquisher"]
	},
	harrowerTitles:["Convergence Victor","Convergence Veteran","Convergence Paragon"]
};
const day=86400000;
function TitleEnabled()
{
	return championTitleConfig.enabled && EraStringToNum(GetServerSetting("CoreShardEra"))>=EraStringToNum(championTitleConfig.minimumEra);
}
function Player(player) { return ValidateObject(player) && player.isChar && !player.npc; }
function TitleMenuAvailable() { return EraStringToNum(GetServerSetting("CoreShardEra"))>=EraStringToNum(championTitleConfig.selectionMenuEra); }
function FamilyAvailable(type)
{
	return !!championTitleConfig.families[type] && (type!==7 || EraStringToNum(GetServerSetting("CoreShardEra"))>=EraStringToNum("tol"));
}
function ReadTitleState(player)
{
	let state;
	try { state=JSON.parse(player.GetTag("EmberChampionProgress")||"{}"); } catch(e) { state={}; }
	if(!state || typeof state!=="object" || Array.isArray(state)) state={};
	if(!state.families || typeof state.families!=="object" || Array.isArray(state.families)) state.families={};
	return state;
}
function FamilyState(state,type)
{
	const now=Date.now(), c=championTitleConfig, old=state.families[type]||{};
	const last=Math.min(now,Math.max(0,Number(old.last)||now));
	const elapsed=Math.max(0,Math.floor((now-last)/day));
	const value=Math.max(0,Math.min(c.scoreCap,Number(old.score)||0)-elapsed*Math.max(0,c.dailyDecay));
	const row={score:value,last:value?last+elapsed*day:now,kills:Math.max(0,Math.min(2000000000,Number(old.kills)||0)),bosses:Math.max(0,Math.min(2000000000,Number(old.bosses)||0))};
	state.families[type]=row;
	return row;
}
function Rank(row)
{
	const t=championTitleConfig.thresholds;
	return row.score>=t[2] && row.bosses>0?3:row.score>=t[1]?2:row.score>=t[0]?1:0;
}
function Save(player,state) { player.SetTag("EmberChampionProgress",JSON.stringify(state)); }
function EarnedRank(state,type)
{
	if(type===8) return Math.max(0,Math.min(3,Number(state.harrowerRank)||0));
	return FamilyAvailable(type)?Rank(FamilyState(state,type)):0;
}
function DisplayEnabled(state)
{
	// Existing saved selections predate this flag. Preserve their display state.
	return typeof state.displayEnabled==="boolean"?state.displayEnabled:!!Number(state.selected);
}
function BestTitleSelection(state)
{
	if(EarnedRank(state,8)) return 8;
	let best=0,bestRank=0,bestScore=0;
	for(const key of Object.keys(championTitleConfig.families))
	{
		const type=Number(key);
		if(!FamilyAvailable(type)) continue;
		const row=FamilyState(state,type), rank=Rank(row);
		if(rank>bestRank || (rank>0 && rank===bestRank && row.score>bestScore))
		{ best=type; bestRank=rank; bestScore=row.score; }
	}
	return best;
}
function ResumeTitle(state)
{
	const last=Number(state.lastSelected)||Number(state.selected)||0;
	return EarnedRank(state,last)?last:BestTitleSelection(state);
}
function SetTitleVisible(state,visible)
{
	if(!visible && Number(state.selected)) state.lastSelected=Number(state.selected);
	state.displayEnabled=visible;
	state.selected=visible?ResumeTitle(state):0;
	if(state.selected) state.lastSelected=state.selected;
}
function ChampionTitleContextCliloc(player)
{
	if(!TitleEnabled() || !Player(player) || player.dead || !player.socket) return 0;
	return TitleMenuAvailable()?6229:6210;
}
function ChampionTitleContextSelect(socket,target,entry)
{
	if(!socket || !TitleEnabled() || !Player(socket.currentChar) || socket.currentChar.dead ||
		!Player(target) || target.serial!==socket.currentChar.serial) return;
	const player=socket.currentChar;
	if(entry===0x6223 && TitleMenuAvailable()) { OpenChampionTitles(player); return; }
	if(entry!==0x6222 || TitleMenuAvailable()) return;
	const state=ReadTitleState(player);
	SetTitleVisible(state,!DisplayEnabled(state));
	Save(player,state);
	RefreshTitle(player);
	player.Refresh();
	if(!state.displayEnabled) player.SysMessage("Your champion title is hidden.");
	else if(state.selected) player.SysMessage("Your champion title is now displayed.");
	else player.SysMessage("Champion titles are enabled. Earn a title to display it.");
}
function ClearDisplay(player)
{
	for(let rank=1;rank<=3;rank++)
	{
		player.SetTag("EmberChampionTitle"+rank,null);
		player.SetTag("EmberChampionTitleUntil"+rank,null);
	}
}
function RefreshTitle(player)
{
	if(!Player(player)) return;
	ClearDisplay(player);
	if(!TitleEnabled()) return;
	const c=championTitleConfig, state=ReadTitleState(player);
	if(DisplayEnabled(state) && !TitleMenuAvailable() && !EarnedRank(state,Number(state.selected)||0))
		SetTitleVisible(state,true);
	const selection=DisplayEnabled(state)?Number(state.selected)||0:0;
	if(selection===8)
	{
		const rank=Math.max(0,Math.min(3,Number(state.harrowerRank)||0));
		if(rank) { player.SetTag("EmberChampionTitle"+rank,c.harrowerTitles[rank-1]); player.SetTag("EmberChampionTitleUntil"+rank,"0"); }
	}
	else if(FamilyAvailable(selection))
	{
		const row=FamilyState(state,selection), rank=Rank(row);
		// Store each lower tier too, so native display automatically downgrades
		// at the correct offline decay boundary without needing a JS timer.
		for(let i=1;i<=rank;i++)
		{
			const remaining=Math.floor((row.score-c.thresholds[i-1])/Math.max(1,c.dailyDecay))+1;
			const until=c.dailyDecay>0?row.last+remaining*day:0;
			player.SetTag("EmberChampionTitle"+i,c.families[selection][i]);
			player.SetTag("EmberChampionTitleUntil"+i,String(until));
		}
	}
	Save(player,state);
}
function RecordChampionTitle(player,type,stage,boss)
{
	if(!TitleEnabled() || !Player(player) || player.isGM || player.isCounselor || !FamilyAvailable(type)) return;
	const c=championTitleConfig, state=ReadTitleState(player), row=FamilyState(state,type), prior=Rank(row);
	const points=boss?c.bossPoints:c.stagePoints[Math.max(0,Math.min(3,Number(stage)-1))];
	row.score=Math.min(c.scoreCap,row.score+Math.max(0,Number(points)||0));
	if(boss) row.bosses=Math.min(2000000000,row.bosses+1);
	else row.kills=Math.min(2000000000,row.kills+1);
	const rank=Rank(row);
	Save(player,state);
	if(rank>prior && player.socket) player.SysMessage("Champion title earned: "+c.families[type][rank]+". Right-click your character to manage titles.");
	if(Number(state.selected)===type || (rank>prior && DisplayEnabled(state) && !TitleMenuAvailable()))
	{ RefreshTitle(player); if(rank!==prior) player.Refresh(); }
}
function RecordHarrowerTitle(player)
{
	if(!TitleEnabled() || !Player(player) || player.isGM || player.isCounselor) return;
	const state=ReadTitleState(player);
	let cleared=0;
	for(let i=1;i<=6;i++) if(FamilyState(state,i).bosses>0) cleared++;
	const rank=cleared>=6?3:cleared>=3?2:1;
	const prior=Number(state.harrowerRank)||0;
	state.harrowerRank=Math.max(prior,rank);
	state.harrowerKills=Math.min(2000000000,(Number(state.harrowerKills)||0)+1);
	Save(player,state);
	if(rank>prior && player.socket) player.SysMessage("Permanent title earned: "+championTitleConfig.harrowerTitles[rank-1]+". Right-click your character to manage titles.");
	if(Number(state.selected)===8 || (rank>prior && DisplayEnabled(state) && !TitleMenuAvailable()))
	{ RefreshTitle(player); if(rank!==prior) player.Refresh(); }
}
function OpenChampionTitles(player)
{
	if(!Player(player) || !player.socket || player.dead) return;
	if(!TitleEnabled()) { player.SysMessage("Champion titles are unavailable in this era."); return; }
	RefreshTitle(player);
	const state=ReadTitleState(player), g=new Gump, selected=DisplayEnabled(state)?Number(state.selected)||0:0;
	g.AddPage(0); g.AddBackground(0,0,560,405,5054);
	g.AddText(20,15,0,"Ember Champion Progression");
	g.AddText(20,40,0,"Select an earned title. Family scores decay daily; boss credit stays.");
	let y=70;
	for(const key of Object.keys(championTitleConfig.families))
	{
		const type=Number(key);
		if(!FamilyAvailable(type)) continue;
		const row=FamilyState(state,type), rank=Rank(row), names=championTitleConfig.families[type];
		if(rank) g.AddButton(20,y,4005,4007,1,0,type);
		g.AddText(55,y,selected===type?0x44:0,names[0]+": "+row.score+" pts | "+row.kills+" kills | "+row.bosses+" bosses");
		g.AddText(55,y+18,0,rank?names[rank]:"Not yet earned");
		y+=39;
	}
	const rank=Math.max(0,Math.min(3,Number(state.harrowerRank)||0));
	if(rank) g.AddButton(20,y,4005,4007,1,0,8);
	g.AddText(55,y,selected===8?0x44:0,"Convergence: "+(rank?championTitleConfig.harrowerTitles[rank-1]:"Not yet earned"));
	y+=26;
	g.AddButton(20,y,4005,4007,1,0,9); g.AddText(55,y,0,"Hide champion title");
	g.Send(player.socket); g.Free();
	Save(player,state);
}
function onGumpPress(socket,button,gumpData)
{
	if(!socket || !Player(socket.currentChar) || socket.currentChar.dead || !TitleEnabled() || button===0) return;
	const player=socket.currentChar,state=ReadTitleState(player);
	if(button===9) SetTitleVisible(state,false);
	else if(EarnedRank(state,button)>0)
	{
		state.selected=button;
		state.lastSelected=button;
		state.displayEnabled=true;
	}
	else return;
	Save(player,state); RefreshTitle(player);
	player.Refresh();
	OpenChampionTitles(player);
}
