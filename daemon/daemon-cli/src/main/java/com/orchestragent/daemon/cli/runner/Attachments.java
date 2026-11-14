package com.orchestragent.daemon.cli.runner;

import com.orchestragent.daemon.cli.client.DaemonApiException;
import com.orchestragent.daemon.cli.client.DaemonClient;
import com.orchestragent.daemon.protocol.AttachmentInfo;
import com.orchestragent.daemon.protocol.ClaimedTask;
import com.orchestragent.daemon.protocol.CommentInfo;
import java.io.IOException;
import java.lang.System.Logger;
import java.lang.System.Logger.Level;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.BasicFileAttributes;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;

/**
 * The files of a task, in its work folder. The files people attached to the issue and its comments are downloaded
 * into {@code attachments/<attachment ID>/<safe name>} before the AI tool runs; the files the AI tool leaves in
 * {@code outputs/} are uploaded when it is done and become attachments of its result comment.
 *
 * <p>Everything here treats the server's file names and the agent's folder as untrusted. A downloaded file gets a name
 * from {@link SafeFileNames} inside a folder named after an ID. The agent can run commands in the work folder, so
 * between two runs it may have replaced {@code attachments} or {@code outputs} (or a folder inside) with a link to
 * somewhere else: such a link is removed, never followed. Of the outputs only plain files directly in the folder
 * are taken, and never through a link, so an agent that was told by a file to hand over {@code ~/.ssh/id_rsa}
 * cannot do it with a link.
 */
public final class Attachments {

    public static final String INPUT_DIR = "attachments";
    public static final String OUTPUT_DIR = "outputs";

    /** Same limits as the server's, so a file is never sent just to be refused. */
    public static final long MAX_FILE_BYTES = 10L * 1024 * 1024;

    public static final int MAX_OUTPUT_FILES = 10;

    /** One run downloads at most this much, so a long issue cannot fill the disk. */
    static final long MAX_TOTAL_BYTES = 100L * 1024 * 1024;

    /** Some file systems store times in two-second steps. */
    private static final Duration CLOCK_SLACK = Duration.ofSeconds(2);

    private static final Logger LOG = System.getLogger(Attachments.class.getName());

    private Attachments() {
    }

    /**
     * One file of the claim after the download: {@code path} is where it is, relative to the work folder, with
     * {@code /} as separator; or {@code problem} says why it is not there.
     */
    public record Local(AttachmentInfo info, String path, String problem) {

        public boolean available() {
            return path != null;
        }
    }

    // ---- inputs ------------------------------------------------------------------------------------------

    /** Every file the claim lists, by attachment ID. Never throws: a file that cannot be had is marked with a problem. */
    public static Map<UUID, Local> download(DaemonClient client, ClaimedTask task, Path workDir) {
        Map<UUID, Local> result = new LinkedHashMap<>();
        List<AttachmentInfo> wanted = listed(task);
        if (wanted.isEmpty()) {
            return result;
        }
        Path root;
        try {
            root = plainDirectory(workDir, INPUT_DIR);
        } catch (IOException e) {
            LOG.log(Level.WARNING, "Cannot prepare the attachments folder: {0}", e.toString());
            wanted.forEach(info -> result.put(info.id(), new Local(info, null, "the folder for attachments could not be prepared")));
            return result;
        }

        long total = 0;
        for (AttachmentInfo info : wanted) {
            if (info.sizeBytes() > MAX_FILE_BYTES) {
                result.put(info.id(), new Local(info, null, "not downloaded: larger than 10 MB"));
            } else if (total + info.sizeBytes() > MAX_TOTAL_BYTES) {
                result.put(info.id(), new Local(info, null, "not downloaded: too much data for one run"));
            } else {
                try {
                    String relative = fetch(client, task.taskId(), info, root);
                    total += info.sizeBytes();
                    result.put(info.id(), new Local(info, relative, null));
                } catch (IOException | DaemonApiException e) {
                    LOG.log(Level.WARNING, "Cannot download attachment {0}: {1}", info.id(), e.getMessage());
                    result.put(info.id(), new Local(info, null, "could not be downloaded"));
                }
            }
        }
        return result;
    }

    /** Downloads one file and returns its path relative to the work folder. */
    private static String fetch(DaemonClient client, UUID taskId, AttachmentInfo info, Path root) throws IOException {
        String name = SafeFileNames.of(info.fileName(), "file");
        Path folder = plainDirectory(root, info.id().toString());
        Path target = folder.resolve(name);
        if (!target.normalize().startsWith(folder)) {
            throw new IOException("The file would leave its folder");
        }
        // A link left by the agent must not be written through: remove whatever is there first.
        Files.deleteIfExists(target);
        Path part = folder.resolve(".download");
        Files.deleteIfExists(part);
        long size = client.downloadAttachment(taskId, info.id(), part, MAX_FILE_BYTES);
        if (size != info.sizeBytes()) {
            Files.deleteIfExists(part);
            throw new IOException("The file has " + size + " bytes, not " + info.sizeBytes());
        }
        Files.move(part, target, StandardCopyOption.REPLACE_EXISTING);
        return INPUT_DIR + "/" + info.id() + "/" + name;
    }

    /** The files of the issue and then of its comments, each once. */
    private static List<AttachmentInfo> listed(ClaimedTask task) {
        Map<UUID, AttachmentInfo> byId = new LinkedHashMap<>();
        task.issue().attachments().forEach(info -> byId.putIfAbsent(info.id(), info));
        if (task.comments() != null) {
            for (CommentInfo comment : task.comments()) {
                comment.attachments().forEach(info -> byId.putIfAbsent(info.id(), info));
            }
        }
        return List.copyOf(byId.values());
    }

    // ---- outputs -----------------------------------------------------------------------------------------

    /** Makes sure the folder the agent hands files over in exists, and is a plain folder. */
    public static void prepareOutputs(Path workDir) throws IOException {
        plainDirectory(workDir, OUTPUT_DIR);
    }

    /** The files to upload, and what to tell the reader about those that are left out. */
    public record Outputs(List<Path> files, List<String> notes) {
    }

    /**
     * The plain files directly in {@code outputs/} that were written since {@code since} (the start of this run:
     * earlier runs' files stay in the folder and are not sent again), at most {@value #MAX_OUTPUT_FILES}, each
     * non-empty and at most 10 MB. Links, folders and other things are never taken.
     */
    public static Outputs collectOutputs(Path workDir, Instant since) {
        List<Path> files = new ArrayList<>();
        List<String> notes = new ArrayList<>();
        Path dir = workDir.resolve(OUTPUT_DIR);
        if (!isPlainDirectory(dir)) {
            return new Outputs(files, notes);
        }
        List<Path> entries;
        try (Stream<Path> list = Files.list(dir)) {
            entries = list.sorted().toList();
        } catch (IOException e) {
            LOG.log(Level.WARNING, "Cannot list the outputs folder: {0}", e.toString());
            return new Outputs(files, notes);
        }
        for (Path entry : entries) {
            String name = entry.getFileName().toString();
            BasicFileAttributes attrs;
            try {
                attrs = Files.readAttributes(entry, BasicFileAttributes.class, LinkOption.NOFOLLOW_LINKS);
            } catch (IOException e) {
                continue;
            }
            if (!attrs.isRegularFile() || attrs.isSymbolicLink() || attrs.isOther()) {
                notes.add(label(name) + " is not a plain file and was not attached");
            } else if (attrs.lastModifiedTime().toInstant().isBefore(since.minus(CLOCK_SLACK))) {
                continue; // left by an earlier run
            } else if (attrs.size() == 0) {
                notes.add(label(name) + " is empty and was not attached");
            } else if (attrs.size() > MAX_FILE_BYTES) {
                notes.add(label(name) + " is larger than 10 MB and was not attached");
            } else if (files.size() >= MAX_OUTPUT_FILES) {
                notes.add(label(name) + " was not attached: at most " + MAX_OUTPUT_FILES + " files can be attached");
            } else {
                files.add(entry);
            }
        }
        return new Outputs(files, notes);
    }

    /** What the server shows people: the file name as the AI tool wrote it, on one line. */
    static String label(String name) {
        return "\"" + name.replaceAll("[\\p{Cntrl}]", " ").strip() + "\"";
    }

    // ---- folders -----------------------------------------------------------------------------------------

    /**
     * {@code parent/name} as a folder that is neither a link nor anything else special. Whatever else is there (a file,
     * a link) is removed first; a missing folder is created.
     */
    static Path plainDirectory(Path parent, String name) throws IOException {
        Path dir = parent.resolve(name);
        if (Files.exists(dir, LinkOption.NOFOLLOW_LINKS) && !isPlainDirectory(dir)) {
            Files.delete(dir);
        }
        if (!Files.exists(dir, LinkOption.NOFOLLOW_LINKS)) {
            Files.createDirectory(dir);
        }
        return dir;
    }

    private static boolean isPlainDirectory(Path dir) {
        try {
            BasicFileAttributes attrs = Files.readAttributes(dir, BasicFileAttributes.class, LinkOption.NOFOLLOW_LINKS);
            return attrs.isDirectory() && !attrs.isSymbolicLink() && !attrs.isOther();
        } catch (IOException e) {
            return false;
        }
    }
}
