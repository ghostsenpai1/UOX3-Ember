// Necromancy uses the shared Ember spell pipeline and status manager.
const familiarNames = ["Shadow minion", "Dark wisp", "Spirit wolf", "Venomous adder", "Vampire bat"];
const familiarSections = ["aos_familiar_minion", "aos_familiar_wisp", "aos_familiar_wolf", "aos_familiar_adder", "aos_familiar_bat"];
const familiarSkills = [300, 500, 600, 800, 1000];
var areaCaster = null, areaDamage = 0, areaElement = 0, areaPrimary = null;
function Effect( target, id, value, seconds ) { TriggerEvent( 6006, "SetEffect", target, id, value, seconds ); }
function Active( target, id ) { return TriggerEvent( 6006, "ActiveEffect", target, id ); }
function Damage( caster, target, amount, element )
{
	var sdi = TriggerEvent( 6001, "GetAosSpellDamageIncrease", caster );
	if( !caster.npc && !target.npc ) sdi = Math.min( 15, sdi );
	var damage = Math.min( 32767, Math.max( 1, Math.floor( amount * ( 100 + sdi ) / 100 )));
	TriggerEvent( 6005, "MagicDamage", target, damage, caster, target.socket, element, false );
}
function CastSpell( caster, sourceChar, target, spell, x, y, z )
{
	if( !TriggerEvent( 6006, "IsAosSchoolEra" )) return;
	var spirit = caster.skills.spiritspeak / 10;
	var seconds = Math.max( 5, Math.floor( spirit / 3 ));
	switch( spell.id )
	{
		case 101:
			if( TriggerEvent( 6006, "SummonSchoolCreature", caster, "aos_animated_dead", 120, null, 0 ))
				target.SetTag( "AosAnimatedCorpse", 1 );
			break;
		case 102: Effect( target, 102, caster.serial, Math.max( 5, seconds / 2 ));	break;
		case 103: Effect( target, 103, 1, seconds ); break;
		case 104:
			var weapon = TriggerEvent( 6006, "WeaponInHand", caster );
			if( ValidateObject( weapon )) Effect( caster, 104, weapon.serial, seconds );
			break;
		case 105: Effect( target, 105, 1, seconds ); break;
		case 106: case 107: case 113: case 116:
			TriggerEvent( 6006, "ApplyForm", caster, spell.id ); break;
		case 108: Effect( target, 108, 1, seconds ); break;
		case 109:
			if( Active( target, 109 )) break;
			var before = target.health;
			target.Damage( Math.max( 1, Math.floor( 8 + spirit / 5 )), 0, caster, true );
			if( !target.dead ) Effect( target, 109, Math.max( 0, before - target.health ), 10 );
			break;
		case 110:
			Damage( caster, target, 12 + spirit / 4, 7 );
			if( ValidateObject( target )) CastArea( caster, target, 2, 6 + spirit / 8, 7, target );
			break;
		case 111:
			target.SetTempTag( "AosStrangleSource", caster.serial );
			Effect( target, 111, 1, 12 ); break;
		case 112: ChooseFamiliar( caster ); break;
		case 114:
			TriggerEvent( 6006, "SummonSchoolCreature", caster, "aos_revenant", 30 + seconds, target, 0 ); break;
		case 115: CastArea( caster, caster, 4, 12 + spirit / 4, 4, null ); break;
	}
}
function CastArea( caster, center, range, damage, element, primary )
{
	areaCaster = caster; areaDamage = damage; areaElement = element; areaPrimary = primary;
	try { AreaCharacterFunction( "OnAreaTarget", center, range, caster.socket ); }
	finally { areaCaster = null; areaPrimary = null; }
}
function OnAreaTarget( center, target )
{
	if( target != areaPrimary && TriggerEvent( 6006, "IsEnemy", areaCaster, target ))
		Damage( areaCaster, target, areaDamage, areaElement );
}
function ChooseFamiliar( caster )
{
	if( caster.npc )
	{
		for( var i = familiarSkills.length - 1; i >= 0; --i )
			if( SummonFamiliar( caster, i )) return;
		return;
	}
	caster.SetTempTag( "AosFamiliarChoiceUntil", ( GetCurrentClock() + 60000 ) | 0 );
	var gump = new Gump;
	gump.AddBackground( 0, 0, 300, 210, 2600 );
	gump.AddText( 25, 15, 0, "Choose a familiar" );
	for( var i = 0; i < familiarNames.length; ++i )
	{
		gump.AddButton( 25, 45 + i * 29, 4005, 4007, 1, 0, i + 1 );
		gump.AddText( 60, 45 + i * 29, 0, familiarNames[i] + " (" + familiarSkills[i] / 10 + ")" );
	}
	gump.Send( caster.socket ); gump.Free();
}
function SummonFamiliar( caster, i )
{
	if( !TriggerEvent( 6006, "IsAosSchoolEra" ) || caster.dead || TriggerEvent( 6006, "HasFamiliar", caster ) ||
		caster.skills.necromancy < familiarSkills[i] || caster.skills.spiritspeak < familiarSkills[i] ) return false;
	return ValidateObject( TriggerEvent( 6006, "SummonSchoolCreature", caster, familiarSections[i], 3600, null, i + 1 ));
}
function onGumpPress( socket, button, gumpData )
{
	var caster = socket.currentChar;
	if( !ValidateObject( caster )) return;
	var until = Number( caster.GetTempTag( "AosFamiliarChoiceUntil" ));
	caster.SetTempTag( "AosFamiliarChoiceUntil", null );
	if( !until || (( until - GetCurrentClock() ) | 0 ) <= 0 || button < 1 || button > 5 ) return;
	if( !SummonFamiliar( caster, button - 1 )) socket.SysMessage( "You cannot summon that familiar." );
}
