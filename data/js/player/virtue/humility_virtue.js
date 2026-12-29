/// <reference path="../../definitions.d.ts" />
// @ts-check

const VirtueName = { Humility: 0 };
const VirtueLevel = { None: 0, Seeker: 1, Follower: 2, Knight: 3 };
const Humility_PetCost = 3200;
const Humility_PetBonus = [0, 10, 20, 30];
const Humility_PetDurationMs = 20 * 60 * 1000;
const Humility_HuntEndDelayMs = 30 * 1000;
const Humility_HuntCooldownMs = 60 * 1000;

/** @type { ( pUser: Character ) => void } */
function Humility_StartPetTarget( pUser )
{
	if( !ValidateObject( pUser ) || pUser.dead || !TriggerEvent( 8020, "Virtue_Enabled", 0 ))
		return;

	var pSocket = pUser.socket;
	if( pSocket == null)
		return;

	var level = TriggerEvent( 8020, "Virtue_GetLevel", pUser, VirtueName.Humility );
	if( level < VirtueLevel.Seeker )
	{
		pSocket.SysMessage( GetDictionaryEntry( 30103, pSocket.language )); // You must be at least a Seeker of Humility to invoke this ability.
		return;
	}
	var msg = GetDictionaryEntry( 30104, pSocket.language ); // Target the pet you wish to embrace with your Humility.
	pSocket.CustomTarget( 0, msg );
}

/** @type { ( pUser: Character, pet: Character ) => void } */
function Humility_OnVirtueUsed( pUser, pet )
{
	if( !TriggerEvent( 8020, "Virtue_Enabled", 0 ) || !ValidateObject( pUser ) || !ValidateObject( pet ) || pUser.dead || !pet.npc || !pet.tamed || !ValidateObject( pet.owner ) || pet.owner.serial != pUser.serial || !pUser.InRange( pet, 12 ) || !pUser.CanSee( pet ))
		return;

	var pSocket = pUser.socket;
	if( pSocket == null )
		return;

	// Check virtue level (cheap double-check)
	var level = TriggerEvent( 8020, "Virtue_GetLevel", pUser, VirtueName.Humility );
	if( level < VirtueLevel.Seeker )
	{
		pSocket.SysMessage( GetDictionaryEntry( 30103, pSocket.language )); // You must be at least a Seeker of Humility to invoke this ability.
		return;
	}

	// Reject dead pets
	if( pet.dead || pet.GetTag( "isPetDead" ) == true)
	{
		pSocket.SysMessage( GetDictionaryEntry( 30105, pSocket.language )); // You cannot embrace Humility on the dead!
		return;
	}

	// Already buffed?
	const activePet = CalcCharFromSer( Number( pUser.GetTempTag( "humility_pet_active" )) || 0 );
	if( Humility_ReadPetData( pet ).ownerSerial || ( ValidateObject( activePet ) && Humility_ReadPetData( activePet ).ownerSerial == pUser.serial && !activePet.dead ))
	{
		pSocket.SysMessage( GetDictionaryEntry( 30106, pSocket.language )); // That pet has already embraced Humility.
		return;
	}

	// Spend some Humility points
	TriggerEvent( 8020, "Virtue_Atrophy", pUser, VirtueName.Humility, Humility_PetCost );
	pSocket.SysMessage( GetDictionaryEntry( 30107, pSocket.language )); // You have lost some Humility.

	// Compute HPR bonus based on path
	var hprBonus = Humility_PetBonus[level] || 0;

	pet.SetTempTag( "HumilityPet", pUser.serial );
	pet.SetTempTag( "HumilityPetRegenBonus", hprBonus );
	pUser.SetTempTag( "humility_pet_active", pet.serial );

	// Visual / text feedback
	pet.TextMessage( "*Your pet surges with the power of your Humility!*" ); // *Your pet surges with the power of your Humility!*
	// Start 20 minute buff timer on the pet (20 * 60 * 1000 = 1,200,000 ms)
	pet.StartTimer( Humility_PetDurationMs, 5002, 8022 );
}

/** @type { ( pUser: Character ) => void } */
function Humility_ToggleHunt( pUser )
{
	if( !ValidateObject( pUser ) || pUser.dead || !TriggerEvent( 8020, "Virtue_Enabled", 0 ))
		return;

	var pSocket = pUser.socket;
	if( pSocket == null )
		return;

	var data = Humility_ReadHuntData( pUser );

	// state: 0=none, 1=active, 2=expiring
	if( data.state === 1 )
	{
		// First time saying it -> start expiring
		if( data.expiring === 0 )
		{
			data.state    = 2; // expiring
			data.expiring = 1;

			Humility_WriteHuntData( pUser, data.state, data.expiring, data.cooldownUntil );

			pSocket.SysMessage( GetDictionaryEntry( 30109, pSocket.language )); // You have ended your journey on the Path of Humility.

			// After 30 seconds, fully clear the hunt data
			pUser.StartTimer( Humility_HuntEndDelayMs, 5001, 8022 );
		}
		else
		{
			//You have already ended your journey on the Path of Humility. You must wait before you restart your path.
			pSocket.SysMessage( GetDictionaryEntry( 30110, pSocket.language ));
		}
	}
	else if( data.state === 2 )
	{
		// You have already ended your journey on the Path of Humility. You must wait before you restart your path.
		pSocket.SysMessage( GetDictionaryEntry( 30110, pSocket.language ));
	}
	else
	{
		// Before starting a new hunt, check cooldown
		var now = Date.now();
		if( data.cooldownUntil && now < data.cooldownUntil )
		{
			pSocket.SysMessage( GetDictionaryEntry( 30111, pSocket.language )); // You must wait before you can begin another Humility Hunt.
			return;
		}

		Humility_StartHunt( pUser );
	}
}

/** @type { ( pUser: Character ) => void } */
function Humility_StartHunt( pUser )
{
	if( !TriggerEvent( 8020, "Virtue_Enabled", 0 ) || !ValidateObject( pUser ) || pUser.dead )
		return;

	var pSocket = pUser.socket;
	if( pSocket == null )
		return;

	if( pUser.visible !== 0 )
	{
		pSocket.SysMessage( GetDictionaryEntry( 30122, pSocket.language ));
		return;
	}

	// state=1 (active), expiring=0, cooldownUntil=0
	Humility_WriteHuntData( pUser, 1, 0, 0 );

	// Apply resist debuff to the player
	Humility_ApplyResistDebuff( pUser );
	pUser.AddScriptTrigger(8023); // humility_registerkill.js

	pSocket.SysMessage( GetDictionaryEntry( 30112, pSocket.language ) ); // You have begun your journey on the Path of Humility. Your resists have been debuffed by 70.
	//You are now on a Humility Hunt. For each kill while you forgo the protection of resists, you shall continue on your path to Humility. You may end your Hunt by speaking \"Lum Lum Lum\" at any time.
	pSocket.SysMessage( GetDictionaryEntry( 30113, pSocket.language ));

	// Optional: visual indicator
	pUser.TextMessage( "*You feel your defenses weaken as you follow the path of Humility.*" ); // *You feel your defenses weaken as you follow the path of Humility.*
}

/** @type { ( pUser: Character ) => void } */
function Humility_OnHuntExpired( pUser )
{
	if( !ValidateObject( pUser ))
		return;

	var pSocket = pUser.socket;

	Humility_ClearResistDebuff( pUser );
	pUser.RemoveScriptTrigger(8023); // humility_registerkill.js

	var now = Date.now(); // ms timestamp
	var cooldownUntil = now + Humility_HuntCooldownMs; // 60s cooldown

	// state back to 0 (none), expiring=0, set cooldown
	Humility_WriteHuntData( pUser, 0, 0, cooldownUntil );

	if( pSocket ) pSocket.SysMessage( GetDictionaryEntry( 30115, pSocket.language )); // Your time on the Path of Humility has ended.
}

/** @type { ( tObject: BaseObject, timerId: number ) => void } */
function onTimer( timerObj, timerID )
{
	if( !ValidateObject( timerObj ))
		return;

	// 5001: Humility Hunt expire
	if( timerID === 5001 )
	{
		// timerObj should be the player who had their hunt expiring
		if( Humility_ReadHuntData( timerObj ).state === 2 ) Humility_OnHuntExpired( timerObj );
		return;
	}

	// 5002: Pet Humility buff expire
	if( timerID === 5002 )
	{
		var pet = timerObj;
		var data = Humility_ReadPetData( pet );

		pet.SetTempTag( "HumilityPetRegenBonus", null );
		pet.SetTempTag( "HumilityPet", null );

		if( data.ownerSerial && data.ownerSerial > 0 )
		{
			var owner = CalcCharFromSer( Number( data.ownerSerial ));
			if( ValidateObject( owner ))
			{
				var pSocket = owner.socket;
				if( pSocket ) pSocket.SysMessage( GetDictionaryEntry( 30116, pSocket.language )); // Your pet's power returns to normal.
				if( Number( owner.GetTempTag( "humility_pet_active" )) == pet.serial ) owner.SetTempTag( "humility_pet_active", null );
			}
		}

		pet.TextMessage( "*Your humility-empowered vigor fades away.*" ); // *Your humility-empowered vigor fades away.*
		return;
	}
}

/** @type { ( tSock: Socket, target: Character | Item | null ) => void } */
function onCallback0( socket, ourObj )
{
	if( !socket || !socket.currentChar )
		return;

	var pUser = socket.currentChar;

	// Ensure valid target
	// socket.GetWord(1) is "cancel" flag in the docs example:
	// if 0 = OK, non-zero = cancelled.
	if( socket.GetByte( 11 ) == 255 )
	{
		// Target cancelled
		return;
	}

	if( !ValidateObject( ourObj ) || !ourObj.isChar )
	{
		socket.SysMessage( GetDictionaryEntry( 30118, socket.language )); // You can only embrace your Humility on a pet.
		return;
	}

	var pet = ourObj;
	var data = Humility_ReadPetData( pet );
	if( data.ownerSerial && data.ownerSerial > 0 )
	{
		socket.SysMessage( GetDictionaryEntry( 30119, socket.language )); //That pet has already embraced Humility.
		return;
	}

	// Delegate to the actual ability logic
	Humility_OnVirtueUsed( pUser, pet );
}

// Temporary combat modifiers; never overwrite a character's permanent attributes.
const HUMILITY_DEBUFF_AMOUNT = 70;
function Humility_ApplyResistDebuff( pChar )
{
	pChar.SetTempTag( "HumilityResistPenalty", HUMILITY_DEBUFF_AMOUNT );
	pChar.Refresh();
}

function Humility_ClearResistDebuff( pChar )
{
	pChar.SetTempTag( "HumilityResistPenalty", null );
	pChar.Refresh();
}

function Humility_ReadPetData( pet )
{
	return { ownerSerial: ValidateObject( pet ) ? Number( pet.GetTempTag( "HumilityPet" )) || 0 : 0 };
}

function Humility_OnLogin( pChar )
{
	if( !ValidateObject( pChar )) return;
	if( Humility_ReadHuntData( pChar ).state )
	{
		pChar.KillJSTimer( 5001, 8022 );
		Humility_OnHuntExpired( pChar );
	}
	else
	{
		if( pChar.GetTempTag( "HumilityResistPenalty" )) Humility_ClearResistDebuff( pChar );
		if( pChar.HasScriptTrigger( 8023 )) pChar.RemoveScriptTrigger( 8023 );
	}
}

// Humility hunt data stored on the player:
// HumilityHunt = "state,expiring,cooldownUntil"
//   state: 0=none, 1=active, 2=expiring
//   expiring: 0/1
//   cooldownUntil: ms timestamp, 0 if none
/** @type { ( pUser: Character ) => { state: number, expiring: number, cooldownUntil: number } } */
function Humility_ReadHuntData( pUser )
{
	var data = { state: 0, expiring: 0, cooldownUntil: 0 };

	if( !ValidateObject( pUser ))
		return data;

	var raw = pUser.GetTag( "HumilityHunt" );
	if( raw && raw.length > 0 )
	{
		var parts = raw.split( "," );

		if( parts.length > 0 )
		{
			var st = Number( parts[0] );
			if( !isNaN( st ) && st >= 0 )
				data.state = st;
		}

		if( parts.length > 1 )
		{
			var ex = Number( parts[1] );
			if( !isNaN( ex ) && ex >= 0 )
				data.expiring = ex;
		}

		if( parts.length > 2 )
		{
			var cd = Number( parts[2] );
			if( !isNaN( cd ) && cd > 0 )
				data.cooldownUntil = cd;
		}
	}

	// Clamp
	if( data.state < 0 || data.state > 2 )
		data.state = 0;
	if( data.expiring < 0 )
		data.expiring = 0;
	if( data.expiring > 1 )
		data.expiring = 1;
	if( data.cooldownUntil < 0 )
		data.cooldownUntil = 0;

	return data;
}

/** @type { ( pUser: Character, state: number, expiring: number, cooldownUntil: number ) => void } */
function Humility_WriteHuntData( pUser, state, expiring, cooldownUntil )
{
	if( !ValidateObject( pUser ))
		return;

	if( state < 0 || state > 2 )
		state = 0;
	if( expiring < 0 )
		expiring = 0;
	if( expiring > 1 )
		expiring = 1;
	if( cooldownUntil < 0 )
		cooldownUntil = 0;

	var val = state.toString() + "," + expiring.toString() + "," + cooldownUntil.toString();
	pUser.SetTag( "HumilityHunt", val );
}
