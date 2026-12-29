/// <reference path="../definitions.d.ts" />
// @ts-check
// Champion Spawn System
// v61 - Updated 7th Feb, 2026
const coreShardEra = EraStringToNum( GetServerSetting( "CoreShardEra" ));
const disableTopDamager = true; // Set to true to disable top damager logic and if so then all loot is free for players to fight over.
const powerScrollMaxReceivers = 6;
const waveScrollChance = 0.25; // Percent per credited normal kill; 0 disables.
const participationRewardChance = 10; // Percent per completed encounter (ML+); 0 disables.
const minimumParticipationDamage = 100; // Total credited damage across the encounter.
const maxTrackedParticipants = 128;

// Rarity weights (higher bonus = rarer; total should sum up to something sensible)
const powerScrollRarityTable = [
	// Lesser scrolls are dropped by normal waves, not the final boss.
	// { bonus: 5,  weight: 60 },  // Wonderous (+5)
	{ bonus: 10, weight: 70 },  // Exalted (+10)
	{ bonus: 15, weight: 25 },  // Mythical (+15)
	{ bonus: 20, weight: 5 }    // Legendary (+20)
	//{ bonus: 25, weight: 1 }    // Ultima (+25)
];

const championRewardTable = [
	{ key: "uniqueList",     weight: 5 },   // rare
	{ key: "sharedList",     weight: 25 },  // common
	{ key: "decorativeList", weight: 10 }   // uncommon
];

/** @type {Record<string, "aos"|"se"|"ml"|"sa">} */
var skillMinERA = {
	// AoS-era skills
	necromancy: "aos",
	chivalry: "aos",
	focus: "aos",

	// Samurai Empire
	bushido: "se",
	ninjitsu: "se",

	// Stygian Abyss / later
	spellweaving: "ml",
	mysticism: "sa",
	throwing: "sa"
};

/** @type { ( skillProp: string ) => boolean } */
function IsSkillAllowedByEra( skillProp )
{
	var minEraName = skillMinERA[skillProp];
	if( !minEraName )
	{
		// No min era defined -> treat as classic skill, always allowed
		return true;
	}

	var minEra = EraStringToNum( minEraName );
	return ( coreShardEra >= minEra );
}

/** @type { ( pKilled: Character, pKiller: CharOrNull ) => boolean } */
function onDeathBlow(pKilled,pKiller)
{
	if(pKilled.GetTag("HarrowerController"))
	{
		TriggerEvent(7506,"EncounterDeath",pKilled);
		return true;
	}
	const altar=CalcItemFromSer(Number(pKilled.GetTag("championSpawnID")));
	if(!ValidateObject(altar) || !altar.GetTag("spawnActive") || ValidateObject(pKilled.owner) || pKilled.GetTempTag("ChampionDeathHandled")) return true;
	if(pKilled.GetTag("championMiniBoss") || pKilled.GetTag("ChampionAuxiliary")) return true;
	const boss=!!pKilled.GetTag("championBoss");
	if(boss && (!altar.GetTag("ChampionBossActive") || String(altar.GetTag("ChampionBossSerial"))!==String(pKilled.serial))) return true;
	pKilled.SetTempTag("ChampionDeathHandled",1);
	const participants=EligibleChampionPlayers(pKilled);
	RegisterEncounterParticipation(altar,participants);
	const stageAtSpawn=Number(pKilled.GetTag("championRank"))||Number(altar.GetTag("spawnStage"))||1;
	for(const entry of participants)
		TriggerEvent(8029,"AwardValor",CalcCharFromSer(entry[0]),stageAtSpawn,boss);
	const spawnData=TriggerEvent(7503,"ChampionSpawnData",Number(altar.GetTag("championType")));
	if(boss)
	{
		// Close the encounter before issuing rewards to prevent duplicate payouts.
		if(!TriggerEvent(7500,"CompleteChampion",altar,participants.length>0)) return true;
		for(const entry of participants) TriggerEvent(7508,"RecordChampionTitle",CalcCharFromSer(entry[0]),Number(altar.GetTag("championType")),stageAtSpawn,true);
		if(participants.length) TriggerEvent(7506,"AwardChampionSkull",altar,CalcCharFromSer(participants[0][0]));
		if(!disableTopDamager && coreShardEra>=EraStringToNum("ml")) RewardTopDamagers(pKilled,altar);
		else if(spawnData && participants.length && coreShardEra>=EraStringToNum("ml")) AwardParticipationReward(altar,spawnData);
		altar.SetTag("ChampionContribution",null);
		if(spawnData && altar.worldnumber===0 && coreShardEra>=EraStringToNum("lbr"))
		{
			const recipients=participants.map(entry=>entry[0]);
			for(let i=recipients.length-1;i>0;i--)
			{
				const j=RandomNumber(0,i);
				[recipients[i],recipients[j]]=[recipients[j],recipients[i]];
			}
			if(recipients.length)
				for(let i=0;i<powerScrollMaxReceivers;i++)
					GiveChampionPowerScroll(CalcCharFromSer(recipients[i%recipients.length]),spawnData,altar);
		}
		return true;
	}
	if(!participants.length || altar.GetTag("ChampionBossActive") || altar.GetTag("ChampionBossPending")) return true;
	for(const entry of participants) TriggerEvent(7508,"RecordChampionTitle",CalcCharFromSer(entry[0]),Number(altar.GetTag("championType")),stageAtSpawn,false);
	const waveReward=TriggerEvent(7507,"RollWaveReward",altar);
	const receiver=CalcCharFromSer(participants[RandomNumber(0,participants.length-1)][0]);
	if(waveReward===2) TriggerEvent(7507,"AwardTranscendence",receiver,altar);
	else if(spawnData && altar.worldnumber===0 && coreShardEra>=EraStringToNum("lbr") &&
		(waveReward===1 || (waveReward===0 && RandomNumber(1,10000)<=waveScrollChance*100)))
		GiveChampionPowerScroll(receiver,spawnData,altar,5);
	const stage=Number(altar.GetTag("spawnStage"))||1;
	// Surviving creatures from earlier waves may still be killed, but cannot farm higher-tier progress.
	if(stageAtSpawn!==stage) return true;
	const data=TriggerEvent(7500,"GetSpawnRankData",stage);
	if(!data || !data.maxKills) return true;
	const kills=(Number(altar.GetTag("killCount"))||0)+1;
	altar.SetTag("killCount",kills);
	if(kills>=data.maxKills) TriggerEvent(7500,"AdvanceChampionSkull",altar);
	else if(Math.floor(kills*5/data.maxKills)!==Number(altar.GetTag("whiteSkullCount")))
		TriggerEvent(7500,"PlaceWhiteSkulls",altar,kills,stage);
	return true;
}

/** @type { ( damaged: Character, attacker: CharOrNull, damageValue: number, damageType: WeatherType ) => boolean } */
function RecordChampionDamage( attacker, damaged, amount )
{
	if( !ValidateObject(attacker) || !ValidateObject(damaged) || amount<=0 || !damaged.GetTag("championSpawnID") ) return;
	const player=attacker.npc ? attacker.owner : attacker;
	if(!ValidateObject(player) || player.npc || player.isGM || player.isCounselor || !player.socket) return;
	let map={};
	try { map=JSON.parse(damaged.GetTempTag("ChampionContributors")||"{}"); } catch(e) {}
	const now=Date.now(), serial=String(player.serial);
	for(const key in map) if(now-map[key][1]>300000) delete map[key];
	const old=map[serial]||[0,now];
	map[serial]=[old[0]+amount,now];
	damaged.SetTempTag("ChampionContributors",JSON.stringify(map));
}
function EligibleChampionPlayers(killed)
{
	let map={};
	try { map=JSON.parse(killed.GetTempTag("ChampionContributors")||"{}"); } catch(e) {}
	const now=Date.now(), entries=[];
	for(const serial in map)
	{
		const player=CalcCharFromSer(Number(serial));
		if( now-map[serial][1]<=300000 && map[serial][0]>0 && ValidateObject(player) && !player.npc && !player.isGM && !player.isCounselor &&
			player.socket && !player.dead && player.worldnumber==killed.worldnumber &&
			player.instanceID==killed.instanceID && player.InRange(killed,100) )
			entries.push([player.serial,map[serial][0]]);
	}
	entries.sort((a,b)=>b[1]-a[1]);
	if(!entries.length) return entries;
	const divisor=killed.maxhp>=3000?16:killed.maxhp>=1000?8:killed.maxhp>=200?4:2;
	return entries.filter(row=>row[1]>=Math.max(1,Math.floor(entries[0][1]/divisor)));
}

/** @type { ( pKilled: Character, altar: Item ) => void } */
function RewardTopDamagers( pKilled, altar )
{
	if( !ValidateObject( pKilled ))
	{
		return;
	}

	const top5=EligibleChampionPlayers(pKilled).slice(0,5);
	const champType=Number(altar.GetTag("championType"))||0;
	const spawnData=TriggerEvent(7503,"ChampionSpawnData",champType);
	if(!spawnData) return;
	let rewards = spawnData.rewards || [];

	// Announce and reward
	if( top5.length > 0 )
	{
		let topDamgerSerial = top5[0][0];
		let topDamagerChar = CalcCharFromSer( topDamgerSerial );
		if( ValidateObject( topDamagerChar ))
		{
			altar.TextMessage( GetDictionaryEntry( 30000 ), topDamagerChar.name ); // The Champion has fallen to %i !

			if( topDamagerChar.socket != null )
			{
				topDamagerChar.socket.SysMessage( GetDictionaryEntry( 30001, topDamagerChar.socket.language )); // You dealt the most damage to the Champion!
			}
		}

		for( let i = 0; i < top5.length; ++i )
		{
			let topSerial = top5[i][0];
			let topDamages = top5[i][1];
			let topPlayer = CalcCharFromSer( topSerial );

			if( ValidateObject( topPlayer ))
			{
				if( topPlayer.socket != null)
				{
					topPlayer.socket.SysMessage( GetDictionaryEntry( 30002, topPlayer.socket.language ), topDamages ); // You were among the top 5 damagers! (%i damage)
					// Give reward item
					if (rewards.length > 0)
					{
						let randIndex = RandomNumber(0, rewards.length - 1);
						let rewardSection = rewards[randIndex];
						CreateDFNItem( topPlayer.socket, topPlayer, rewardSection, 1, "ITEM", true );
					}
				}
			}
		}

		// Normal rewards (weighted by Unique/Shared/Decorative)
		var uniqueGiven = false;

		for (var k = 0; k < top5.length; ++k)
		{
			var topSerial = top5[k][0];
			var topDamages = top5[k][1];
			var topPlayer = CalcCharFromSer( topSerial );

			if( ValidateObject( topPlayer ))
			{
				if( topPlayer.socket != null )
				{
					topPlayer.socket.SysMessage( GetDictionaryEntry( 30002, topPlayer.socket.language ), topDamages ); // You were among the top 5 damagers! (%i damage)
				}

				// Weighted category rewards
				uniqueGiven = GiveChampionStandardReward( topPlayer, spawnData, uniqueGiven );
			}
		}


	}
	else
	{
		altar.TextMessage( GetDictionaryEntry( 30003 )); // The Champion has fallen!
	}
}

/** @type { () => number } */
function RollPowerScrollBonus()
{
	var total = 0;
	for( var i = 0; i < powerScrollRarityTable.length; ++i )
	{
		total += powerScrollRarityTable[i].weight;
	}

	var roll = RandomNumber( 0, total - 1 );
	var accum = 0;

	for( var j = 0; j < powerScrollRarityTable.length; ++j )
	{
		accum += powerScrollRarityTable[j].weight;
		if( roll < accum )
			return powerScrollRarityTable[j].bonus;
	}
	return 5;
}

/** @type { ( spawnData: any ) => string | null } */
function RollPowerScrollSkill( spawnData )
{
	if( !spawnData || !spawnData.powerScrollSkills || spawnData.powerScrollSkills.length === 0 )
		return null;

	var list = spawnData.powerScrollSkills;
	var allowed = [];

	// Filter list by era
	for( var i = 0; i < list.length; ++i )
	{
		var skillProp = list[i];
		if( IsSkillAllowedByEra( skillProp ))
			allowed.push( skillProp );
	}

	if( allowed.length === 0 )
		return null;

	var idx = RandomNumber( 0, allowed.length - 1 );
	return allowed[idx];
}

// DFN section name: powerscroll_<skill>_<bonus>
/** @type { ( spawnData: any ) => string | null } */
function RollPowerScrollSection( spawnData )
{
	var skillProp = RollPowerScrollSkill( spawnData );
	if( !skillProp )
		return null;

	var bonus = RollPowerScrollBonus();
	return "powerscroll_" + skillProp + "_" + bonus;
}

// Give one power scroll to player (Fel-only)
/** @type { ( player: Character, spawnData: any, altar: Item ) => void } */
function GiveChampionPowerScroll( player, spawnData, altar, bonus )
{
	if( !ValidateObject( player ) || !spawnData || !ValidateObject( altar ))
		return;

	var facet = altar.worldnumber;
	if( facet !== 0 )
		return;

	var skill = RollPowerScrollSkill(spawnData);
	var sectionID = skill ? "powerscroll_"+skill+"_"+(bonus||RollPowerScrollBonus()) : null;
	if( !sectionID )
		return;

	if (player.socket != null)
	{
		var scroll = CreateDFNItem( player.socket, player, sectionID, 1, "ITEM", true );
		if( ValidateObject( scroll ))
		{
			scroll.Refresh();
			TriggerEvent(8030,"DuplicateScroll",player,sectionID,altar);
			player.socket.SysMessage( GetDictionaryEntry( 30004, player.socket.language )); // Scroll of Power reward notice
		}
	}
}

/** @type { ( spawnData: any, key: string ) => string[] } */
function RewardListForCategory( spawnData, key )
{
	if( !spawnData )
	{
		return [];
	}

	var list = spawnData[key];
	if( !list || !list.length )
	{
		return [];
	}
	return list;
}

/** @type { ( spawnData: any, uniqueAlreadyGiven: boolean ) => ("uniqueList"|"sharedList"|"decorativeList") | null } */
function RollChampionRewardCategory( spawnData, uniqueAlreadyGiven )
{
	var candidates = [];
	for( var i = 0; i < championRewardTable.length; ++i )
	{
		var entry = championRewardTable[i];
		if( entry.key === "uniqueList" && uniqueAlreadyGiven )
			continue;

		var list = RewardListForCategory( spawnData, entry.key );
		if( list.length === 0 )
			continue;

		candidates.push( entry );
	}

	if( candidates.length === 0 )
		return null;

	var total = 0;
	for( var j = 0; j < candidates.length; ++j )
	{
		total += candidates[j].weight;
	}

	var roll = RandomNumber( 0, total - 1 );
	var accum = 0;

	for( var k = 0; k < candidates.length; ++k )
	{
		accum += candidates[k].weight;
		if (roll < accum)
			return candidates[k].key;
	}
	return null;
}

/** @typedef {{ section: string, category: "uniqueList"|"sharedList"|"decorativeList" }} ChampionRewardPick */
/** @type { ( spawnData: any, uniqueAlreadyGiven: boolean ) => (string | ChampionRewardPick | null) } */
function RollChampionRewardSection( spawnData, uniqueAlreadyGiven )
{
	var category = RollChampionRewardCategory( spawnData, uniqueAlreadyGiven );
	if( !category )
	{
		if( spawnData && spawnData.rewards && spawnData.rewards.length > 0 )
		{
			var idxLegacy = RandomNumber( 0, spawnData.rewards.length - 1 );
			return spawnData.rewards[idxLegacy];
		}
		return null;
	}

	var pool = RewardListForCategory( spawnData, category );
	if( pool.length === 0 )
		return null;

	var idx = RandomNumber( 0, pool.length - 1 );
	return { section: pool[idx], category: category };
}

/** @type { ( player: Character, spawnData: any, uniqueAlreadyGiven: boolean ) => boolean } */
function GiveChampionStandardReward( player, spawnData, uniqueAlreadyGiven )
{
	if( !ValidateObject( player ) || !spawnData )
		return uniqueAlreadyGiven;

	var result = RollChampionRewardSection( spawnData, uniqueAlreadyGiven );
	if( !result)
		return uniqueAlreadyGiven;

	var sectionID, category;
	if( typeof result === "string" )
	{
		sectionID = result;
		category = "Legacy";
	}
	else
	{
		sectionID = result.section;
		category = result.category;
	}

	var item = CreateDFNItem( player.socket, player, sectionID, 1, "ITEM", true );
	if( ValidateObject( item ))
	{
		item.Refresh();
		if(category === "uniqueList") return true;
	}

	return uniqueAlreadyGiven;
}

 // Encounter-wide credit is separate from boss-only power scroll eligibility.
function ReadParticipation(altar)
{
	try { return JSON.parse(altar.GetTag("ChampionContribution")||"{}"); }
	catch(e) { return {}; }
}
function RegisterEncounterParticipation(altar,participants)
{
	if(!participationRewardChance || coreShardEra<EraStringToNum("ml") || !participants.length) return;
	const credit=ReadParticipation(altar);
	for(const [serial,damage] of participants) credit[serial]=(Number(credit[serial])||0)+damage;
	const entries=Object.entries(credit).sort((a,b)=>b[1]-a[1]).slice(0,maxTrackedParticipants);
	altar.SetTag("ChampionContribution",JSON.stringify(Object.fromEntries(entries)));
}
function AwardParticipationReward(altar,spawnData)
{
	if(!participationRewardChance || RandomNumber(1,10000)>participationRewardChance*100) return;
	const entries=[];
	for(const [serial,damage] of Object.entries(ReadParticipation(altar)))
	{
		const player=CalcCharFromSer(Number(serial));
		if(damage>=minimumParticipationDamage && ValidateObject(player) && !player.npc && !player.dead && !player.isGM && !player.isCounselor &&
			player.socket && player.worldnumber===altar.worldnumber && player.instanceID===altar.instanceID && player.InRange(altar,45))
			entries.push([player,damage]);
	}
	if(!entries.length) return;
	// Weighted lottery without granting a reward to every contributor.
	let roll=RandomNumber(1,entries.reduce((sum,row)=>sum+row[1],0));
	for(const [player,damage] of entries)
	{
		roll-=damage;
		if(roll>0) continue;
		const pick=RollChampionRewardSection(spawnData,false);
		if(!pick) return;
		const item=CreateDFNItem(player.socket,player,typeof pick==="string"?pick:pick.section,1,"ITEM",true);
		if(ValidateObject(item)) { item.Refresh(); player.SysMessage("You have earned a reward for your contribution to the encounter."); }
		return;
	}
}
