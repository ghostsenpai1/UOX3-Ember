// AoS item insurance policy. Edit these settings/functions to customize your shard.
// Native code handles possession checks, bank payment, saved coverage and death protection.
const insuranceRules = {
    allowBlessed: false,
    allowSpellbooks: false,
    allowStacks: false,       // Includes single items that are normally stackable.
    allowCorpses: false,
    allowImmovable: false,    // Items with movable = 2.
    allowMounts: false,       // Mount layer.
    allowContainers: false,
    allowQuivers: true,       // Exception to the container restriction.

    containerTypes: [1, 8, 20, 87], // Container, locked container, trade window, trash container.
    quiverItemIDs: [0x2FB7],
    quiverSectionPrefixes: ["ember_quiver"],

    // Mount token, key rings and potion kegs.
    excludedItemIDs: [0x204E, 0x1011, 0x1769, 0x176A, 0x176B, 0x1940, 0x1941, 0x1942, 0x1943],
    excludedSectionFragments: ["sigil", "potionkeg"],
    excludedScriptIDs: [5058,7507] // Bag of sending and champion scrolls.
};

// Called by native code before accepting a new policy, including requests from other scripts.
// Return a boolean. Use player for any additional shard-specific requirements.
function InsuranceEligible( player, item )
{
    if( !ValidateObject( player ) || !ValidateObject( item ) || !item.isItem )
        return false;

    var rules = insuranceRules;
    if( ( !rules.allowBlessed && item.isNewbie ) ||
        ( !rules.allowSpellbooks && item.isSpellBook ) ||
        ( !rules.allowStacks && ( item.isPileable || item.amount != 1 )) ||
        ( !rules.allowCorpses && item.corpse ) ||
        ( !rules.allowImmovable && item.movable == 2 ) ||
        ( !rules.allowMounts && item.layer == 0x19 ))
        return false;

    var section = ( item.sectionID || "" ).toLowerCase();
    var quiver = rules.quiverItemIDs.indexOf( item.id ) != -1 ||
        rules.quiverSectionPrefixes.some( function( prefix ) { return section.indexOf( prefix.toLowerCase() ) == 0; } );

    if( !rules.allowContainers && !( quiver && rules.allowQuivers ) &&
        ( rules.containerTypes.indexOf( item.type ) != -1 || item.itemsinside != 0 ))
        return false;

    if( quiver && !rules.allowQuivers )
        return false;

    if( rules.excludedItemIDs.indexOf( item.id ) != -1 ||
        rules.excludedSectionFragments.some( function( fragment ) { return section.indexOf( fragment.toLowerCase() ) != -1; } ))
        return false;

    var scripts = item.scriptTriggers;
    return !rules.excludedScriptIDs.some( function( scriptID ) { return scripts.indexOf( scriptID ) != -1; } );
}

function InsuranceAvailable( player )
{
    return ValidateObject( player ) && !player.npc && !player.dead && player.socket &&
        EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "aos" ) &&
        GetServerSetting( "ItemInsuranceEnabled" );
}

function InsuranceTarget( socket )
{
    socket.CustomTarget( 0, "Select an item to change its insurance coverage. Press Escape to finish." );
}

function InsuranceContextMenu( socket, target, entry )
{
    var player = socket.currentChar;
    if( !InsuranceAvailable( player ) || target != player ) return;
    if( entry == 0x6220 )
        InsuranceTarget( socket );
    else if( entry == 0x6221 )
    {
        player.autoRenewInsurance = !player.autoRenewInsurance;
        socket.SysMessage( player.autoRenewInsurance ? "Insured items will be automatically renewed on death." :
            "Automatic insurance renewal is disabled." );
    }
}

function onCallback0( socket, target )
{
    var player = socket.currentChar;
    if( !InsuranceAvailable( player ) || ( !ValidateObject( target ) && socket.GetWord( 11 ) == 0xFFFF )) return;
    if( ValidateObject( target ) && target.isItem )
    {
        if( player.ToggleItemInsurance( target ))
            target.Refresh();
    }
    else
        socket.SysMessage( "Select an item in your backpack or on your paperdoll." );
    InsuranceTarget( socket );
}
