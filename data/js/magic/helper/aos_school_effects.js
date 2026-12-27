// Shared state and target validation for the AoS spell schools.
const schoolScript = 6006;
const forms = [106, 107, 113, 116];
const temporaryEffects = [102, 103, 104, 105, 108, 109, 111, 203, 205, 206];

function IsAosSchoolEra() { return TriggerEvent( 6005, "IsAosCombatEra" ); }
function ActiveEffect( character, spell )
{
	if( !IsAosSchoolEra() || !ValidateObject( character )) return 0;
	var until = Number( character.GetTempTag( "AosSpellUntil" + spell ));
	return until && (( until - GetCurrentClock() ) | 0 ) > 0 ? Number( character.GetTempTag( "AosSpell" + spell )) || 0 : 0;
}

function SetEffect( character, spell, value, seconds )
{
	if( !ValidateObject( character ) || !IsAosSchoolEra() ) return;
	character.KillJSTimer( spell, schoolScript );
	character.SetTempTag( "AosSpell" + spell, value );
	character.SetTempTag( "AosSpellUntil" + spell, ( GetCurrentClock() + Math.max( 1, seconds ) * 1000 ) | 0 );
	character.AddScriptTrigger( schoolScript );
	character.StartTimer( spell == 111 ? 2000 : seconds * 1000, spell, schoolScript );
	character.UpdateStats( 0 );
}

function ClearEffect( character, spell, fromTimer )
{
	if( !fromTimer ) character.KillJSTimer( spell, schoolScript );
	character.SetTempTag( "AosSpell" + spell, null );
	character.SetTempTag( "AosSpellUntil" + spell, null );
	character.UpdateStats( 0 );
}

function IsEnemy( caster, target )
{
	if( !ValidateObject( target ) || target == caster || target.dead || !target.vulnerable || target.aitype == 17 ||
		target.worldnumber != caster.worldnumber || target.instanceID != caster.instanceID ||
		!caster.CanSee( target ) || target.region.isSafeZone || !target.region.canCastAggressive ) return false;
	if( target.owner == caster || ( ValidateObject( caster.owner ) && ( caster.owner == target || caster.owner == target.owner ))) return false;
	return true;
}

function WeaponInHand( caster )
{
	for( var layer = 1; layer <= 2; ++layer )
	{
		var item = caster.FindItemLayer( layer );
		if( ValidateObject( item ) && item.hidamage > 0 ) return item;
	}
	return null;
}

function ValidateSchoolTarget( caster, target, spell )
{
	if( !IsAosSchoolEra() ) return false;
	var error = null;
	if( spell == 101 && ( !ValidateObject( target ) || !target.isItem || !target.corpse || target.GetTag( "AosAnimatedCorpse" ))) error = "That corpse cannot be animated.";
	if( [102, 103, 105, 108, 109, 110, 111, 114].indexOf( spell ) != -1 && !IsEnemy( caster, target )) error = "That is not a valid enemy.";
	if( [201, 202, 209].indexOf( spell ) != -1 && ( !ValidateObject( target ) || target.dead )) error = "That character cannot receive this spell.";
	if( ( spell == 104 || spell == 203 ) && !ValidateObject( WeaponInHand( caster ))) error = "You must be wielding a weapon.";
	if( forms.indexOf( spell ) != -1 && !caster.GetTag( "AosNecroForm" ) && ( caster.isPolymorphed || caster.isIncognito || caster.isDisguised )) error = "You cannot transform while another disguise is active.";
	if( spell == 112 && HasFamiliar( caster )) error = "You already have a familiar.";
	if( error && caster.socket != null ) caster.socket.SysMessage( error );
	return !error;
}

function HasFamiliar( caster )
{
	return caster.GetFollowerList().some( function( pet ){ return ValidateObject( pet ) && !pet.dead && pet.GetTag( "AosFamiliar" ); } );
}

function SummonSchoolCreature( caster, section, seconds, target, familiar )
{
	var x = caster.x + 1, y = caster.y, z = caster.z;
	if( DoesDynamicBlock( x, y, z, caster.worldnumber, caster.instanceID, false, false, false, false ) || DoesStaticBlock( x, y, z, caster.worldnumber, false ) || DoesMapBlock( x, y, z, caster.worldnumber, false, false, false, false )) x = caster.x - 1;
	if( DoesDynamicBlock( x, y, z, caster.worldnumber, caster.instanceID, false, false, false, false ) || DoesStaticBlock( x, y, z, caster.worldnumber, false ) || DoesMapBlock( x, y, z, caster.worldnumber, false, false, false, false )) return null;
	var pet = SpawnNPC( section, x, y, z, caster.worldnumber, caster.instanceID, false );
	if( !ValidateObject( pet )) return null;
	TriggerEvent( 6005, "FinishSummon", caster, pet, true, true, null, target );
	if( !ValidateObject( pet ) || pet.owner != caster ) return null;
	pet.SetTimer( Timer.SUMMONTIME, seconds * 1000 );
	if( familiar )
	{
		pet.SetTag( "AosFamiliar", familiar );
		pet.AddScriptTrigger( schoolScript );
		pet.StartTimer( 2000, 900, schoolScript );
	}
	return pet;
}

function ApplyForm( caster, spell )
{
	var previous = Number( caster.GetTag( "AosNecroForm" ));
	if( previous ) EndForm( caster );
	if( previous == spell ) return;
	if( caster.isonhorse ) caster.Dismount();
	caster.SetTag( "AosNecroOriginalBody", caster.id );
	caster.SetTag( "AosNecroOriginalHue", caster.colour );
	caster.SetTag( "AosNecroForm", spell );
	caster.AddScriptTrigger( schoolScript );
	caster.isPolymorphed = true;
	// Use creature bodies already present in Ember's data.
	if( spell == 106 ) caster.id = 0x001d; // Existing beast-form body.
	if( spell == 107 ) caster.id = 0x0018;
	if( spell == 113 ) caster.colour = 0x847e;
	if( spell == 116 ) caster.id = 0x001a;
	caster.Refresh();
	caster.UpdateStats( 0 );
	caster.StartTimer( 2000, 901, schoolScript );
}

function EndForm( caster, fromTimer )
{
	if( !caster.GetTag( "AosNecroForm" )) return;
	if( !fromTimer ) caster.KillJSTimer( 901, schoolScript );
	if( !caster.dead ) caster.id = Number( caster.GetTag( "AosNecroOriginalBody" )) || caster.orgID;
	if( !caster.dead ) caster.colour = Number( caster.GetTag( "AosNecroOriginalHue" )) || 0;
	caster.isPolymorphed = false;
	caster.SetTag( "AosNecroForm", null );
	caster.SetTag( "AosNecroOriginalBody", null );
	caster.SetTag( "AosNecroOriginalHue", null );
	caster.Refresh();
	caster.UpdateStats( 0 );
}

function onDeath( character, corpse )
{
	EndForm( character );
	for( var spell of temporaryEffects ) ClearEffect( character, spell );
	return true;
}

function onLogin( socket, character )
{
	if( !ValidateObject( character ) || !character.GetTag( "AosNecroForm" )) return;
	if( !IsAosSchoolEra() ) EndForm( character );
	else if( !character.GetJSTimer( 901, schoolScript )) character.StartTimer( 2000, 901, schoolScript );
}

function onTimer( character, timer )
{
	if( !ValidateObject( character )) return;
	if( timer == 900 )
	{
		var owner = character.owner;
		if( !IsAosSchoolEra() || !ValidateObject( owner ) || owner.dead || character.dead ) { character.Delete(); return; }
		var kind = Number( character.GetTag( "AosFamiliar" ));
		if( owner.InRange( character, 12 ))
		{
			if( kind == 2 && owner.karma < 0 ) owner.mana += Math.max( 1, Math.floor( -owner.karma / 4000 ));
			if( kind == 3 ) owner.stamina += 1;
		}
		character.StartTimer( 2000, 900, schoolScript );
		return;
	}
	if( timer == 901 )
	{
		var form = Number( character.GetTag( "AosNecroForm" ));
		if( !form ) return;
		if( character.dead || !IsAosSchoolEra() ) { EndForm( character, true ); return; }
		if( form == 106 ) character.health += 4;
		if( form == 107 ) { character.mana += 3; character.health = Math.max( 1, character.health - 1 ); }
		if( form == 113 ) { character.mana += 1; character.stamina += 2; if( character.poison > 0 && character.poison <= 4 ) character.SetPoisoned( 0, 0, character ); }
		character.StartTimer( 2000, 901, schoolScript );
		return;
	}
	if( timer == 111 )
	{
		var source = CalcCharFromSer( Number( character.GetTempTag( "AosStrangleSource" )) );
		if( !ActiveEffect( character, 111 ) || !ValidateObject( source ) || source.dead || !IsEnemy( source, character )) { ClearEffect( character, 111, true ); return; }
		var amount = Math.max( 1, Math.floor( source.skills.spiritspeak / 100 * ( 1 + ( 1 - character.stamina / Math.max( 1, character.maxstamina )) * 2 )));
		TriggerEvent( 6005, "MagicDamage", character, amount, source, character.socket, 7, false );
		character.StartTimer( 2000, 111, schoolScript );
		return;
	}
	var remaining = ( Number( character.GetTempTag( "AosSpellUntil" + timer )) - GetCurrentClock() ) | 0;
	if( remaining > 0 && IsAosSchoolEra() ) { character.StartTimer( remaining, timer, schoolScript ); return; }
	if( timer == 109 && !character.dead && IsAosSchoolEra() ) character.health += Math.max( 0, Number( character.GetTempTag( "AosSpell109" )) || 0 );
	ClearEffect( character, timer, true );
}

function onAttack( attacker, defender, skill, hitLoc, damage )
{
	if( damage > 0 && IsAosSchoolEra() && Number( attacker.GetTag( "AosFamiliar" )) == 5 && ValidateObject( attacker.owner )) attacker.owner.health += damage;
}
