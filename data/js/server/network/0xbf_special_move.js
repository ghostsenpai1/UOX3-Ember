/// <reference path="../../definitions.d.ts" />
// @ts-check
function ClearSpecialMove( pUser, abilityID )
{
    if( !ValidateObject( pUser )) return;
    var socket = pUser.socket;
    if( socket )
    {
        var toSend = new Packet;
        toSend.ReserveSize( 5 );
        toSend.WriteByte( 0, 0xbf );
        toSend.WriteShort( 1, 5 );
        toSend.WriteShort( 3, 0x21 ); // Clear current weapon ability.
        socket.Send( toSend );
        toSend.Free();
    }
    pUser.SetTempTag( "abilityID", null );
    pUser.SetTempTag( "abilityWeapon", null );
    pUser.SetTempTag( "AosValidatedMove", null );
    // Keep the timestamp of the last paid ability for repeated-use mana cost.
}

function DeactivateSpecialMove( pUser, abilityID )
{
    ClearSpecialMove( pUser, abilityID );
}
