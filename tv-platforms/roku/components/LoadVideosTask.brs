sub init()
    m.top.functionName = "loadVideos"
end sub

sub loadVideos()
    apiBase = "https://jqvwvayrjmwphgpdnrbm.supabase.co/rest/v1/thoci_videos"
    apiKey = "sb_publishable_SH1gmg8dVbIFYZmiYeIDQA_ZLg8DnzP"
    query = "?select=id,title,speaker,media_url,published&published=eq.true&order=created_at.asc&limit=100"

    request = CreateObject("roUrlTransfer")
    request.SetUrl(apiBase + query)
    request.SetCertificatesFile("common:/certs/ca-bundle.crt")
    request.InitClientCertificates()
    request.AddHeader("apikey", apiKey)
    request.AddHeader("Authorization", "Bearer " + apiKey)
    request.AddHeader("Accept", "application/json")

    response = request.GetToString()
    if response = invalid or response = ""
        m.top.loadError = "Unable to reach programme library"
        return
    end if

    rows = ParseJson(response)
    if rows = invalid
        m.top.loadError = "Programme library returned invalid data"
        return
    end if

    root = CreateObject("roSGNode", "ContentNode")
    for each row in rows
        if row.media_url <> invalid and row.title <> invalid
            mediaUrl = row.media_url
            lowerUrl = LCase(mediaUrl)
            streamFormat = ""
            if Instr(1, lowerUrl, ".m3u8") > 0
                streamFormat = "hls"
            else if Instr(1, lowerUrl, ".mp4") > 0
                streamFormat = "mp4"
            end if

            if streamFormat <> ""
                item = root.createChild("ContentNode")
                item.title = row.title
                item.url = mediaUrl
                item.streamFormat = streamFormat
                if row.speaker <> invalid then item.description = row.speaker
            end if
        end if
    end for

    m.top.videos = root
end sub
