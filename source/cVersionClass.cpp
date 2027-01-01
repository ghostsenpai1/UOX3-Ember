//o------------------------------------------------------------------------------------------------o
//|	File		-	cVersionClass.cpp
//|	Date		-	10/17/2002
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Handles version info for builds
//o------------------------------------------------------------------------------------------------o
#include <string>
#include "cVersionClass.h"

//o------------------------------------------------------------------------------------------------o
// product info
//o------------------------------------------------------------------------------------------------o
const std::string VER				= "0.99";
const std::string BUILD				= "7f";
const std::string REALBUILD			= "1";
const std::string SVER				= "2.0";
const std::string CVER				= "2.0";
const std::string IVER				= "2.0";
// Public release name; change this for the next named/calendar release.
const std::string RELEASE_NAME		= "2027";
const std::string PRODUCT			= "UOX3 Ember";
const std::string NAME				= "UOX3 Ember";
const std::string EMAIL				= "https://github.com/ghostsenpai1/UOX3-Ember";
const std::string PROGRAMMERS		= "UOX3 Development Team and UOX3 Ember contributors";

//////////////////////////////////////////////////////////////////////
// Construction/Destruction
//////////////////////////////////////////////////////////////////////
CVersionClass::CVersionClass()
{
}
//o------------------------------------------------------------------------------------------------o
CVersionClass::~CVersionClass()
{

}

std::string CVersionClass::GetVersion( void )
{
	return VER;
}

std::string CVersionClass::GetReleaseName( void )
{
	return RELEASE_NAME;
}

std::string CVersionClass::GetReleaseTitle( void )
{
	return PRODUCT + " " + RELEASE_NAME;
}

std::string CVersionClass::GetBuild( void )
{
	return BUILD;
}

std::string CVersionClass::GetRealBuild( void )
{
	return REALBUILD;
}

std::string CVersionClass::GetScriptVersion( void )
{
	return SVER;
}

std::string CVersionClass::GetCharacterVersion( void )
{
	return CVER;
}

std::string CVersionClass::GetItemVersion( void )
{
	return IVER;
}

std::string CVersionClass::GetProductName( void )
{
	return PRODUCT;
}

std::string CVersionClass::GetName( void )
{
	return NAME;
}

std::string CVersionClass::GetEmail( void )
{
	return EMAIL;
}

std::string CVersionClass::GetProgrammers( void )
{
	return PROGRAMMERS;
}
