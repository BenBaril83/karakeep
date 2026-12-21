// Downloads videos with yt-dlp, on this machine. Used by the video worker, and
// by the remote sandbox on behalf of video workers configured with
// SANDBOX_REMOTE_URL.

import fs from "fs";
import path from "path";
import { execa } from "execa";

import serverConfig from "@karakeep/shared/config";
import logger from "@karakeep/shared/logger";

import type { ResolvedDomainCredential } from "@karakeep/shared/types/domainCredentials";
import { credentialsForUrl } from "@karakeep/shared/utils/domainCredentials";

import type { VideoDownloader } from "./common";
import { getProxyAgent, resolveValidatedRedirectUrl } from "../../network";
import { subprocessEnv } from "../utils/subprocessEnv";
import { deleteVideoFile, findVideoFile, VIDEO_TMP_FOLDER } from "./common";

// yt-dlp reads cookies from a Netscape-format file. The domain is bound to
// the cookie there, so it isn't sent to other hosts.
function toNetscapeCookies(cookies: ResolvedDomainCredential[]) {
  return [
    "# Netscape HTTP Cookie File",
    ...cookies.map(
      (c) => `.${c.domain}\tTRUE\t/\tTRUE\t0\t${c.name}\t${c.value}`,
    ),
    "",
  ].join("\n");
}

// The header values are login secrets, so they stay out of the logs.
function redactValues(text: string, credentials: ResolvedDomainCredential[]) {
  return credentials.reduce(
    (acc, c) => acc.split(c.value).join("<redacted>"),
    text,
  );
}

function prepareYtDlpArguments(
  url: string,
  proxy: string | undefined,
  assetPath: string,
  credentials: ResolvedDomainCredential[],
  cookieFile: string | undefined,
) {
  // yt-dlp performs its own HTTP requests and can follow redirects that this
  // process cannot validate. Full SSRF protection depends on an egress proxy or
  // network policy that blocks internal/private targets.
  const ytDlpArguments = [url];
  if (serverConfig.crawler.maxVideoDownloadSize > 0) {
    ytDlpArguments.push(
      "-f",
      `best[filesize<${serverConfig.crawler.maxVideoDownloadSize}M]`,
    );
  }

  ytDlpArguments.push(...serverConfig.crawler.ytDlpArguments);
  for (const header of credentials.filter((c) => c.type === "header")) {
    ytDlpArguments.push("--add-headers", `${header.name}:${header.value}`);
  }
  if (cookieFile) {
    ytDlpArguments.push("--cookies", cookieFile);
  }
  ytDlpArguments.push("-o", assetPath);
  ytDlpArguments.push("--no-playlist");
  if (proxy) {
    ytDlpArguments.push("--proxy", proxy);
  }
  return ytDlpArguments;
}

export const localVideoDownloader: VideoDownloader = {
  download: async ({
    jobId,
    url,
    runProxy,
    assetId,
    domainCredentials,
    abortSignal,
  }) => {
    let normalizedUrl: string;
    try {
      const resolvedUrl = await resolveValidatedRedirectUrl(
        url,
        { signal: abortSignal },
        runProxy,
      );
      normalizedUrl = resolvedUrl.toString();
    } catch (error) {
      return {
        status: "skipped",
        reason: error instanceof Error ? error.message : String(error),
      };
    }

    const assetPath = path.join(VIDEO_TMP_FOLDER, assetId);
    await fs.promises.mkdir(VIDEO_TMP_FOLDER, { recursive: true });

    const credentials = credentialsForUrl(domainCredentials, normalizedUrl);
    const cookies = credentials.filter((c) => c.type === "cookie");
    // Doesn't start with the asset id, so findVideoFile doesn't mistake it for
    // the video.
    const cookieFile = path.join(VIDEO_TMP_FOLDER, `cookies-${assetId}.txt`);
    if (cookies.length > 0) {
      await fs.promises.writeFile(cookieFile, toNetscapeCookies(cookies), {
        mode: 0o600,
      });
    }

    const proxy = getProxyAgent(normalizedUrl, runProxy);
    const ytDlpArguments = prepareYtDlpArguments(
      normalizedUrl,
      proxy?.proxy.toString(),
      assetPath,
      credentials,
      cookies.length > 0 ? cookieFile : undefined,
    );

    try {
      logger.info(
        `[VideoCrawler][${jobId}] Attempting to download a file from "${normalizedUrl}" to "${assetPath}" using the following arguments: "${redactValues(ytDlpArguments.join(" "), credentials)}"`,
      );
      await execa("yt-dlp", ytDlpArguments, {
        cancelSignal: abortSignal,
        // The proxy, if any, is passed in the arguments.
        ...subprocessEnv(),
      });
    } catch (e) {
      const err = e as Error;
      err.message = redactValues(err.message, credentials);
      if (
        err.message.includes("ERROR: Unsupported URL:") ||
        err.message.includes("No media found")
      ) {
        return {
          status: "skipped",
          reason: `"${normalizedUrl}" isn't one of the supported yt-dlp URLs`,
        };
      }
      await deleteVideoFile(jobId, assetId);
      return {
        status: "failed",
        reason:
          "stderr" in err && err.stderr
            ? redactValues(String(err.stderr), credentials)
            : err.message,
      };
    } finally {
      await fs.promises.rm(cookieFile, { force: true });
    }

    const downloadPath = await findVideoFile(assetId);
    if (!downloadPath) {
      return { status: "skipped", reason: "yt-dlp didn't download anything" };
    }
    logger.info(
      `[VideoCrawler][${jobId}] Finished downloading a file from "${normalizedUrl}" to "${downloadPath}"`,
    );
    return { status: "downloaded", path: downloadPath };
  },
};
