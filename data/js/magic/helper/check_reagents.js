/// <reference path="../../definitions.d.ts" />
// @ts-check
function GetAosEquipmentAttribute( caster, property, cap )
{
	var coreEra = EraStringToNum( GetServerSetting( "CoreShardEra" ));
	if( coreEra < EraStringToNum( "aos" ) || EraStringToNum( GetServerSetting( "ArmorCalculation" )) < EraStringToNum( "aos" ))
		return 0;

	var total = Math.max( 0, Number( caster[property]) || 0 );
	for( var layer = 1; layer <= 24; ++layer )
	{
		if( layer == 11 || layer == 16 || layer == 21 ) continue; // Hair, facial hair and backpack.
		if( layer == 9 && coreEra < EraStringToNum( "ml" )) continue;
		var item = caster.FindItemLayer( layer );
		if( ValidateObject( item ))
			total += Math.max( 0, Number( item[property]) || 0 );
	}
	return Math.min( cap, Math.floor( total ));
}

// Unlike other attributes, faster casting can be negative and must be summed before capping.
function GetAosFasterCasting( caster, cap )
{
	var coreEra = EraStringToNum( GetServerSetting( "CoreShardEra" ));
	if( coreEra < EraStringToNum( "aos" ) || EraStringToNum( GetServerSetting( "ArmorCalculation" )) < EraStringToNum( "aos" )) return 0;
	var total = Number( caster.aosFasterCasting ) || 0;
	for( var layer = 1; layer <= 24; ++layer )
	{
		if( layer == 11 || layer == 16 || layer == 21 ) continue;
		if( layer == 9 && coreEra < EraStringToNum( "ml" )) continue;
		var item = caster.FindItemLayer( layer );
		if( ValidateObject( item )) total += Number( item.aosFasterCasting ) || 0;
	}
	return Math.max( -32768, Math.min( cap || 2, total ));
}

function GetSpellRecoveryDelay( caster, delay )
{
	var coreEra = EraStringToNum( GetServerSetting( "CoreShardEra" ));
	if( coreEra < EraStringToNum( "aos" ) || EraStringToNum( GetServerSetting( "ArmorCalculation" )) < EraStringToNum( "aos" )) return delay;
	if( delay == 1.0 ) delay = 1.5; // Default AoS recovery is six quarter-second ticks.
	return Math.max( 0, delay - GetAosEquipmentAttribute( caster, "aosFasterCastRecovery", 6 ) * 0.25 );
}

function GetSpellManaCost( caster, baseMana )
{
	var lmc = GetAosEquipmentAttribute( caster, "aosLowerManaCost", 40 );
	var cost = Math.floor( baseMana * ( 100 - lmc ) / 100 );
	if( TriggerEvent( 6005, "IsAosCombatEra" ) && TriggerEvent( 6006, "ActiveEffect", caster, 108 ) > 0 ) cost = Math.ceil( cost * 1.25 );
	return cost;
}

// Roll once for the whole spell. The caller must use this result for both check and consumption.
function SkipSpellReagents( caster )
{
	var lrc = GetAosEquipmentAttribute( caster, "aosLowerReagentCost", 100 );
	return lrc >= 100 || ( lrc > 0 && RandomNumber( 1, 100 ) <= lrc );
}

function CheckReagents( mChar, mSpell )
{
	var anyItemID = 0xffff; // Match reagents by section ID instead of item ID
	for( var i = 0; i < mSpell.reagents.length; ++i )
	{
		var reagent = mSpell.reagents[i];
		var reagentCount = reagent.length > 2 ? mChar.ResourceCount( anyItemID, reagent[2], -1, reagent[0] ) : mChar.ResourceCount( anyItemID, -1, -1, reagent[0] );
		if( reagentCount < reagent[1] )
		{
			if( mChar.socket != null )
			{
				mChar.socket.SysMessage( GetDictionaryEntry( 702, mChar.socket.language )); // You do not have enough reagents to cast that spell.
			}
			return false;
		}
	}
	return true;
}

function DeleteReagents( mChar, mSpell )
{
	var anyItemID = 0xffff; // Match reagents by section ID instead of item ID
	for( var i = 0; i < mSpell.reagents.length; ++i )
	{
		var reagent = mSpell.reagents[i];
		if( reagent.length > 2 )
		{
			mChar.UseResource( reagent[1], anyItemID, reagent[2], -1, reagent[0] );
		}
		else
		{
			mChar.UseResource( reagent[1], anyItemID, -1, -1, reagent[0] );
		}
	}
}
